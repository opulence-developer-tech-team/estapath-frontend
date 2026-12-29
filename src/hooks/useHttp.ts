import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import axios, { isAxiosError, isTimeout, isUnavailable, MONEY_WRITE_TIMEOUT_MS } from "@/lib/axios";
import { IDEMPOTENCY_HEADER } from "@/constants/sale";
import { newIdempotencyKey, requestSignature } from "@/utils/idempotency";
import { HttpMethod, RequestErrorCode } from "@/utils/enum";
import { retryStore } from "@/lib/retryStore";
import { ApiErrorBody, HttpRequestConfigProps } from "@/types/http";
import { AUTH_QUERY_KEYS, NOT_A_SAVE_PATHS, NO_REFRESH_PATHS, PLATFORM_PREFIX, ROUTES } from "@/constants/auth";
import { sharedContent } from "@/resources/shared";

export const useHttp = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  // This hook's entry in the retry store (the Try again button).
  const retryKey = useRef(Symbol("request"));
  // A1 (14 December 2026): every write carries an Idempotency-Key, the same
  // one while the same request is sent again (Try again, a second tap), so
  // the server does it once. Forgotten once it succeeds.
  const writeKeys = useRef(new Map<string, string>());

  useEffect(() => {
    const key = retryKey.current;
    return () => retryStore.clear(key);
  }, []);

  const sendHttpRequest = useCallback(
    async function send(props: HttpRequestConfigProps) {
      const { successRes, errorRes, onTimeout, requestConfig } = props;
      retryStore.clear(retryKey.current);
      setError(null);
      setIsLoading(true);

      const isWrite = requestConfig.method !== HttpMethod.Get;
      // A money write brings its own key (useIdempotencyKey) and may take
      // longer: it is saved even if the browser stops waiting, and sending
      // it again only replays it. Every other write gets a key here.
      const ownKey = requestConfig.headers?.[IDEMPOTENCY_HEADER];
      const signature = isWrite && !ownKey ? requestSignature(requestConfig.method, requestConfig.url, requestConfig.body, requestConfig.params) : null;
      if (signature && !writeKeys.current.has(signature)) writeKeys.current.set(signature, newIdempotencyKey());
      const headers = { "Content-Type": "application/json", ...requestConfig.headers, ...(signature && { [IDEMPOTENCY_HEADER]: writeKeys.current.get(signature)! }) };
      const timeout = requestConfig.timeout ?? (ownKey ? MONEY_WRITE_TIMEOUT_MS : undefined);

      try {
        const res = await axios.request({
          url: `/api/v1${requestConfig.url}`,
          method: requestConfig.method,
          headers,
          ...(requestConfig.params && { params: requestConfig.params }),
          ...(requestConfig.body !== undefined && { data: requestConfig.body }),
          ...(timeout && { timeout }),
        });

        if (signature) writeKeys.current.delete(signature);
        successRes(res);
      } catch (caught: unknown) {
        const error = isAxiosError<ApiErrorBody>(caught) ? caught : null;

        // No answer in time to a write: the server may have saved it after
        // the browser stopped waiting. Read the page again and say so; Try
        // again sends the same key, so it can't be done twice (A1).
        if (isWrite && isTimeout(error) && !NOT_A_SAVE_PATHS.some((path) => requestConfig.url.startsWith(path))) {
          retryStore.set(retryKey.current, () => void send(props));
          setError(sharedContent.maybeSaved);
          onTimeout?.();
          return;
        }

        if (errorRes && error?.response && errorRes(error.response) === false) {
          setError(null);
          return;
        }

        let errorMessage = sharedContent.genericError;

        // No answer at all is almost always a bad connection; a timeout or a
        // 503 means the service is briefly unavailable. Both offer Try again,
        // which sends this same request again.
        if (error?.code === RequestErrorCode.Network) {
          errorMessage = sharedContent.networkError;
        } else if (isUnavailable(error)) {
          errorMessage = sharedContent.serviceUnavailable;
        } else if (error?.response?.data?.description) {
          errorMessage = error.response.data.description;
        }
        if (isUnavailable(error)) retryStore.set(retryKey.current, () => void send(props));

        // The refresh interceptor already tried; the session is over.
        const url = error?.config?.url ?? "";
        const isCredentialsCheck = NO_REFRESH_PATHS.some((path) => url.startsWith(path));
        if (error?.response?.status === 401 && !isCredentialsCheck) {
          errorMessage = sharedContent.sessionExpired;
          const isPlatform = pathname?.startsWith(PLATFORM_PREFIX);
          const signIn = new URLSearchParams({ [AUTH_QUERY_KEYS.REDIRECT_TO]: pathname ?? ROUTES.DASHBOARD });
          router.replace(isPlatform ? ROUTES.PLATFORM_LOGIN : `${ROUTES.SIGN_IN}?${signIn}`);
        }

        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [router, pathname]
  );

  return { isLoading, sendHttpRequest, error, setError };
};
