import { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { HttpMethod, MessageResponse } from "@/utils/enum";

type HttpRequestConfigType = {
  url: string;
  method: HttpMethod;
  params?: Record<string, unknown>;
  body?: unknown;
  // Extra headers, e.g. Idempotency-Key on money POSTs.
  headers?: Record<string, string>;
  // Longer than the default for an upload (a ledger photo on a slow phone).
  timeout?: number;
};

// Every API response: utils.customResponse in the backend.
export interface ApiResponseBody<T = unknown> {
  message: MessageResponse;
  description: string;
  data: T;
}

// The body of an error response from the API.
export interface ApiErrorBody {
  message?: MessageResponse;
  description?: string;
  data?: Record<string, unknown> | null;
}

export interface HttpRequestConfigProps {
  requestConfig: HttpRequestConfigType;
  successRes: (res: AxiosResponse) => void;
  // Return false to prevent default error handling.
  errorRes?: (error: AxiosResponse<ApiErrorBody>) => boolean | void;
  // A write that got no answer in time: it may have been saved, so the page
  // reads again what it shows (A1). The message says to check.
  onTimeout?: () => void;
}

// A request the refresh interceptor has already retried once, and a GET
// already sent again after the service was unavailable (P2-FIX).
export interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  retried?: boolean;
  retriedUnavailable?: boolean;
}

// Sends a failed request again (retryStore).
export type RetryRequest = () => void;
