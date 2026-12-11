import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";

import axios, { isUnavailable } from "@/lib/axios";
import { retryStore } from "@/lib/retryStore";
import { ApiErrorBody, HttpRequestConfigProps } from "@/types/http";
import { AUTH_QUERY_KEYS, NO_REFRESH_PATHS, PLATFORM_PREFIX, ROUTES } from "@/constants/auth";
import { sharedContent } from "@/resources/shared";

export const useHttp = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const pathname = usePathname();
  // This hook's entry in the retry store (the Try again button).
  const retryKey = useRef(Symbol("request"));

  useEffect(() => {
    const key = retryKey.current;
    return () => retryStore.clear(key);
  }, []);

  const sendHttpRequest = useCallback(
    async function send(props: HttpRequestConfigProps) {
      const { successRes, errorRes, requestConfig } = props;
      retryStore.clear(retryKey.current);
      setError(null);
      setIsLoading(true);

      try {
        const res = await axios.request({
          url: `/api/v1${requestConfig.url}`,
          method: requestConfig.method,
          headers: { "Content-Type": "application/json", ...requestConfig.headers },
          ...(requestConfig.params && { params: requestConfig.params }),
          ...(requestConfig.body !== undefined && { data: requestConfig.body }),
          ...(requestConfig.timeout && { timeout: requestConfig.timeout }),
        });

        successRes(res);
      } catch (caught: unknown) {
        const error = isAxiosError<ApiErrorBody>(caught) ? caught : null;

        if (errorRes && error?.response && errorRes(error.response) === false) {
          setError(null);
          return;
        }

        let errorMessage = sharedContent.genericError;

        // No answer at all is almost always a bad connection; a timeout or a
        // 503 means the service is briefly unavailable. Both offer Try again,
        // which sends this same request again.
        if (error?.code === "ERR_NETWORK") {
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
