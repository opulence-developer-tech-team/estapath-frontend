import appConfig from "@/lib/config";
import { NO_REFRESH_PATHS, REFRESH_PATHS } from "@/constants/auth";
import { PLATFORM_API_PREFIX } from "@/constants/platform";
import { ApiRequestConfig, ApiResponse } from "@/types/http";
import { RequestErrorCode } from "@/utils/enum";

// Every request to the API, over the browser's own fetch. It keeps axios's
// shape (request, get, post, isAxiosError), which every screen uses, without
// its 24 KB (18 Part A3). What it promises is in tests/unit/requests.test.ts,
// which passed on axios first and passes here unchanged.

const TIMEOUT_MS = 15000;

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

class RequestError<T = unknown> extends Error {
  constructor(
    readonly code: RequestErrorCode,
    readonly config: ApiRequestConfig,
    readonly response?: ApiResponse<T>
  ) {
    super(response ? `Request failed with status code ${response.status}` : code);
    this.name = "RequestError";
  }
}

export const isAxiosError = <T = unknown>(error: unknown): error is RequestError<T> => error instanceof RequestError;

// No answer within the wait: the request may still have been done.
export const isTimeout = (error: unknown) => isAxiosError(error) && error.code === RequestErrorCode.Timeout;

// The service was unavailable: a 503, a timeout, or no connection.
export const isUnavailable = (error: unknown) =>
  isAxiosError(error) && (error.response?.status === SERVICE_UNAVAILABLE || error.code === RequestErrorCode.Timeout || error.code === RequestErrorCode.Network);

const addressOf = ({ url = "", params }: ApiRequestConfig) => {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params ?? {})) if (value !== undefined && value !== null) query.append(name, String(value));
  const asked = query.toString();
  // An address can already ask something (?repId=…): added to, not begun again.
  return `${appConfig.apiUrl}${url}${asked && `${url.includes("?") ? "&" : "?"}${asked}`}`;
};

// JSON when it is JSON; otherwise the text as it came (a CSV, a proxy's own page).
const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

// Sent once. The API is on its own origin (api. in production, :4000
// locally) and its session cookies are httpOnly, so every request sends
// credentials. The wait covers the answer's download, not only its start.
const sendOnce = async <T>(config: ApiRequestConfig): Promise<ApiResponse<T>> => {
  const { method = "GET", data, signal, responseType, timeout = TIMEOUT_MS } = config;
  const headers = new Headers({ Accept: "application/json", ...config.headers });
  const isFile = data instanceof Blob;
  // A type with no body would only cost the browser a question first (CORS).
  if (data === undefined) headers.delete("Content-Type");
  else if (!isFile && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const stop = new AbortController();
  const leave = () => stop.abort();
  let isLate = false;
  const wait = setTimeout(() => {
    isLate = true;
    stop.abort();
  }, timeout);
  signal?.addEventListener("abort", leave);
  if (signal?.aborted) leave();

  let response: ApiResponse<T>;
  try {
    const body = data === undefined ? undefined : isFile ? data : JSON.stringify(data);
    const res = await fetch(addressOf(config), { method, headers, body, credentials: "include", signal: stop.signal });
    response = {
      status: res.status,
      headers: Object.fromEntries(res.headers),
      data: (responseType === "blob" ? await res.blob() : parsed(await res.text())) as T,
    };
  } catch {
    throw new RequestError(signal?.aborted ? RequestErrorCode.Cancelled : isLate ? RequestErrorCode.Timeout : RequestErrorCode.Network, config);
  } finally {
    clearTimeout(wait);
    signal?.removeEventListener("abort", leave);
  }
  if (response.status < 200 || response.status >= 300) throw new RequestError(RequestErrorCode.Refused, config, response);
  return response;
};

// One refresh at a time per session kind: requests that fail together wait
// for the same refresh instead of each rotating the token.
const inFlight = new Map<string, Promise<boolean>>();

const refreshSession = (url: string): Promise<boolean> => {
  const existing = inFlight.get(url);
  if (existing) return existing;

  const refresh = sendOnce({ url, method: "POST" })
    .then(() => true)
    // 409: another tab refreshed a moment ago; the browser already has the
    // new cookies, so the original request can simply be retried.
    .catch((error: unknown) => isAxiosError(error) && error.response?.status === CONFLICT)
    .finally(() => inFlight.delete(url));

  inFlight.set(url, refresh);
  return refresh;
};

const refreshPathFor = (url: string) =>
  url.startsWith(PLATFORM_API_PREFIX) ? REFRESH_PATHS.PLATFORM_ADMIN : REFRESH_PATHS.USER;

const request = async <T>(config: ApiRequestConfig): Promise<ApiResponse<T>> => {
  const { url = "", method = "GET" } = config;
  // The access cookie lasts 15 minutes. On a 401, refresh once and send the
  // request again; if the refresh fails, the 401 reaches useHttp, which
  // signs out.
  let canRefresh = !NO_REFRESH_PATHS.some((path) => url.startsWith(path));
  // A GET only reads, so it is safe to send twice: when the service is
  // unavailable, wait a moment and send it once more before showing the
  // message (P2-FIX). Writes are never repeated on their own; the message's
  // Try again button lets the person send them again.
  let canRepeat = method.toUpperCase() === "GET";

  for (;;) {
    try {
      return await sendOnce<T>(config);
    } catch (error) {
      if (canRefresh && isAxiosError(error) && error.response?.status === UNAUTHORIZED) {
        canRefresh = false;
        if (!(await refreshSession(refreshPathFor(url)))) throw error;
      } else if (canRepeat && isUnavailable(error)) {
        canRepeat = false;
        await new Promise((resolve) => setTimeout(resolve, UNAVAILABLE_RETRY_DELAY_MS));
      } else throw error;
    }
  }
};

type Extras = Omit<ApiRequestConfig, "url" | "method" | "data">;

const axios = {
  request,
  get: <T>(url: string, extras?: Extras) => request<T>({ ...extras, url }),
  post: <T>(url: string, data?: unknown, extras?: Extras) => request<T>({ ...extras, url, method: "POST", data }),
};

export default axios;
