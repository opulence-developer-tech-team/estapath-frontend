import { isIP } from "node:net";
import { ServerReadOptions, ServerReadOutcome } from "@/types/serverData";
import { ServerReadResult, SessionCookie } from "@/utils/enum";
import { CallerAgent, FallbackReason } from "@/utils/serverEnum";

// Doc 10 §8: the web server reading a screen's data from the API as the
// signed-in visitor. Plain functions with no Next imports, so the unit tests
// can drive them with a fake fetch; src/lib/serverApi.ts wires them to the
// request (cookies, headers, connection()).

const API_PREFIX = "/api/v1";
// A JWT: base64url parts and dots. Anything else is not sent.
const TOKEN = /^[A-Za-z0-9_\-.]{10,4096}$/;

// Requirement A: the visitor's address for the API's rate limit is the entry
// the trusted proxy in front of the web server added: the rightmost one.
// Everything to its left came from the browser and is ignored. With no
// proxy in front (local runs), `next start` fills the header from the
// connection only when the browser sent none, so a browser that sends one
// picks its own address there: see doc 10 §8.11 A.
export const visitorAddress = (forwardedFor: string | null | undefined): string | null => {
  const last = forwardedFor?.split(",").pop()?.trim();
  // An IPv4 or IPv6 address, nothing else (no ports, names or lists).
  return last && isIP(last) ? last : null;
};

// One line per screen, with the result, the reason, the path and the status
// only: never a cookie, a token, a header, an address or any data.
export const serverReadLine = (screen: string, outcome: ServerReadOutcome) =>
  outcome.ok
    ? `[server data] ${ServerReadResult.Used} - screen: [${screen}] - status: [200]`
    : `[server data] ${ServerReadResult.Fallback} - reason: [${outcome.reason}] - screen: [${screen}] - path: [${outcome.path}] - status: [${outcome.status ?? "none"}]`;

// An API path with ids as ":id", for the log.
export const pathShape = (path: string) => path.split("?")[0].replace(/\/[a-f0-9]{24}(?=\/|$)/g, "/:id");

const failure = (reason: FallbackReason, path: string, status: number | null): ServerReadOutcome => ({ ok: false, reason, path: `${API_PREFIX}${pathShape(path)}`, status });

// Reads every path in parallel with the visitor's access cookie, and gives
// all of their data or the first failure (doc 10 §8.6: a screen gets all of
// its server data or none of it). Only the access cookie is sent, only to
// the API's internal address, and a redirect is never followed. One wait
// covers all the calls. A failure does not stop the others: stopping a read
// still in flight left about 1 in 50 of the web server's responses open
// after their last byte (24 December, serverData.spec); they end anyway
// within the same wait, and the first failure is what is reported.
export const readAll = async (paths: string[], options: ServerReadOptions): Promise<ServerReadOutcome> => {
  if (!TOKEN.test(options.accessToken)) return failure(FallbackReason.NoCookie, paths[0] ?? "", null);
  const fetchImpl = options.fetchImpl ?? fetch;
  const signal = AbortSignal.timeout(options.timeoutMs);
  const headers: Record<string, string> = {
    Accept: "application/json",
    Cookie: `${SessionCookie.Access}=${options.accessToken}`,
    "User-Agent": CallerAgent.WebServer,
    ...(options.visitor && { "X-Forwarded-For": options.visitor }),
  };
  let first: ServerReadOutcome | null = null;
  const fail = (outcome: ServerReadOutcome) => {
    first ??= outcome;
    return null;
  };

  const results = await Promise.all(
    paths.map(async (path) => {
      try {
        const res = await fetchImpl(`${options.apiBase}${API_PREFIX}${path}`, { method: "GET", headers, cache: "no-store", redirect: "manual", signal });
        if (res.status >= 300 && res.status < 400) return fail(failure(FallbackReason.Redirect, path, res.status));
        if (res.status !== 200) return fail(failure(FallbackReason.Status, path, res.status));
        const body = (await res.json().catch(() => null)) as { data?: unknown } | null;
        if (!body || typeof body !== "object" || body.data === undefined || body.data === null) return fail(failure(FallbackReason.BadAnswer, path, res.status));
        return { data: body.data };
      } catch (caught) {
        const timedOut = caught instanceof Error && (caught.name === "TimeoutError" || (caught.name === "AbortError" && signal.reason?.name === "TimeoutError"));
        return fail(failure(timedOut ? FallbackReason.Timeout : FallbackReason.Network, path, null));
      }
    })
  );
  if (first) return first;
  return { ok: true, data: results.map((result) => result!.data) };
};

// Two steps, for a screen whose other reads depend on its first answers (the
// buyer's page: its estates' names, its campaign). `more` names the second
// step's paths from the first step's data; none, no second call. One time
// budget covers both steps, and the screen gets all of it or none (§8.6).
export const readInTwo = async (paths: string[], more: (data: unknown[]) => string[], options: ServerReadOptions): Promise<ServerReadOutcome> => {
  const started = Date.now();
  const first = await readAll(paths, options);
  if (!first.ok) return first;
  const next = more(first.data);
  if (!next.length) return first;
  const left = options.timeoutMs - (Date.now() - started);
  if (left <= 0) return failure(FallbackReason.Timeout, next[0], null);
  const second = await readAll(next, { ...options, timeoutMs: left });
  return second.ok ? { ok: true, data: [...first.data, ...second.data] } : second;
};
