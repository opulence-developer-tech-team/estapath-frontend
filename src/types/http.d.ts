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

// What src/lib/axios.ts is asked, and what it answers.
export interface ApiRequestConfig {
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  // A Blob is sent as it is; anything else as JSON.
  data?: unknown;
  timeout?: number;
  signal?: AbortSignal;
  responseType?: "blob";
}

// Each screen names its own answer's type where it reads it, as before.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ApiResponse<T = any> {
  status: number;
  headers: Record<string, string | undefined>;
  data: T;
}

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
  successRes: (res: ApiResponse) => void;
  // Return false to prevent default error handling.
  errorRes?: (error: ApiResponse<ApiErrorBody>) => boolean | void;
  // A write that got no answer in time: it may have been saved, so the page
  // reads again what it shows (A1). The message says to check.
  onTimeout?: () => void;
}

// Sends a failed request again (retryStore).
export type RetryRequest = () => void;
