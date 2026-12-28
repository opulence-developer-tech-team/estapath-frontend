import { FallbackReason } from "@/utils/serverEnum";

// Doc 10 §8: a screen's data as the web server read it, for the first paint
// only. `token` is new for every read: the browser uses the data only if it
// hasn't used that token before in this tab (requirement B). `readAt` is when
// it was read (server clock, ms), for anything relative to "now".
export interface ServerData<T> {
  token: string;
  readAt: number;
  data: T;
}

// What a screen's client component takes from its page:
// - pending: the server's data is on its way (the Suspense fallback): show
//   the skeleton and read nothing;
// - initial: the server's data, or null when it fell back (read in the
//   browser, as before).
// - now: the web server's clock when it rendered the screen, for anything
//   relative to "now" when there is no server data (doc 10 §8.11).
export interface ServerScreenProps<T> {
  pending?: boolean;
  initial?: ServerData<T> | null;
  now?: number;
}

export interface ServerReadOptions {
  // API_INTERNAL_URL, from config only.
  apiBase: string;
  accessToken: string;
  // The visitor's address for the API's rate limit, or null.
  visitor: string | null;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export type ServerReadOutcome =
  | { ok: true; data: unknown[] }
  | { ok: false; reason: FallbackReason; path: string; status: number | null };
