import Axios, { AxiosError, isAxiosError } from "axios";
import appConfig from "@/lib/config";
import { NO_REFRESH_PATHS, REFRESH_PATHS } from "@/constants/auth";
import { PLATFORM_API_PREFIX } from "@/constants/platform";
import { RetriableRequestConfig } from "@/types/http";

// The API is on its own origin (api. in production, :4000 locally); its
// session cookies are httpOnly, so every request sends credentials.
const axios = Axios.create({
  baseURL: appConfig.apiUrl,
  withCredentials: true,
  timeout: 15000,
  headers: { Accept: "application/json" },
});

// A money write may take longer: it is saved even if the browser stops
// waiting, and Try again only replays it. Against the distant test database
// a confirm or reversal took over 15 s at times (6 December 2026);
// same-region production takes well under 1 s. useHttp gives this wait to
// writes that bring their own key (useIdempotencyKey: the money forms);
// every other write now has a key too (A1), with the usual 15 s.
export const MONEY_WRITE_TIMEOUT_MS = 30000;

const CONFLICT = 409;
const UNAUTHORIZED = 401;
const SERVICE_UNAVAILABLE = 503;
const UNAVAILABLE_RETRY_DELAY_MS = 1000;
// Axios's codes for a request that timed out or never reached the server.
const NO_ANSWER_CODES = ["ECONNABORTED", "ETIMEDOUT", "ERR_NETWORK"];

// No answer within the wait: the request may still have been done.
export const isTimeout = (error: unknown) => isAxiosError(error) && !error.response && ["ECONNABORTED", "ETIMEDOUT"].includes(error.code ?? "");

// The service was unavailable: a 503, a timeout, or no connection.
export const isUnavailable = (error: unknown) =>
  isAxiosError(error) && (error.response?.status === SERVICE_UNAVAILABLE || (!error.response && NO_ANSWER_CODES.includes(error.code ?? "")));

// One refresh at a time per session kind: requests that fail together wait
// for the same refresh instead of each rotating the token.
const inFlight = new Map<string, Promise<boolean>>();

const refreshSession = (path: string): Promise<boolean> => {
  const existing = inFlight.get(path);
  if (existing) return existing;

  const refresh = axios
    .post(path, undefined, { retried: true } as RetriableRequestConfig)
    .then(() => true)
    // 409: another tab refreshed a moment ago; the browser already has the
    // new cookies, so the original request can simply be retried.
    .catch((error: unknown) => isAxiosError(error) && error.response?.status === CONFLICT)
    .finally(() => inFlight.delete(path));

  inFlight.set(path, refresh);
  return refresh;
};

const refreshPathFor = (url: string) =>
  url.startsWith(PLATFORM_API_PREFIX) ? REFRESH_PATHS.PLATFORM_ADMIN : REFRESH_PATHS.USER;

// The access cookie lasts 15 minutes. On a 401, refresh once and retry the
// request; if the refresh fails, the 401 reaches useHttp, which signs out.
axios.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableRequestConfig | undefined;
  const url = config?.url ?? "";
  const refreshable =
    error.response?.status === UNAUTHORIZED &&
    config &&
    !config.retried &&
    !NO_REFRESH_PATHS.some((path) => url.startsWith(path));

  if (!refreshable) throw error;

  config.retried = true;
  if (!(await refreshSession(refreshPathFor(url)))) throw error;
  return axios.request(config);
});

// A GET only reads, so it is safe to send twice: when the service is
// unavailable, wait a moment and send it once more before showing the
// message (P2-FIX). Writes are never repeated on their own; the message's
// Try again button lets the person send them again.
axios.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as RetriableRequestConfig | undefined;
  const isGet = (config?.method ?? "get").toLowerCase() === "get";
  if (!config || !isGet || config.retriedUnavailable || !isUnavailable(error)) throw error;

  config.retriedUnavailable = true;
  await new Promise((resolve) => setTimeout(resolve, UNAVAILABLE_RETRY_DELAY_MS));
  return axios.request(config);
});

export { isAxiosError };

export default axios;
