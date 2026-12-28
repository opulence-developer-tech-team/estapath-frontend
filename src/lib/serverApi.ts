import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { connection } from "next/server";
import appConfig from "@/lib/config";
import { readAll, readInTwo, serverReadLine, visitorAddress } from "@/lib/serverRead";
import { AUTH_API } from "@/constants/auth";
import { ServerData, ServerReadOutcome } from "@/types/serverData";
import { SignedInAccount } from "@/types/user";
import { SessionCookie } from "@/utils/enum";
import { FallbackReason } from "@/utils/serverEnum";

// Doc 10 §8: a screen's data read on the web server, as the signed-in
// visitor, for the first paint only.
// - connection() first: during a prerender or a link prefetch it never
//   resolves, so a prefetch makes no data call (requirement C).
// - Only the access cookie, only to API_INTERNAL_URL, no redirects, no
//   caching of any kind (§8.5).
// - All of the screen's data or none: null means "read it in the browser",
//   exactly as before (§8.6).
// - One log line per read, with no cookie, token, address or data.

// The visitor's address as the trusted proxy in front of us saw it (§8.11 A).
export const forwardedVisitor = async () => visitorAddress((await headers()).get("x-forwarded-for"));

// `more`: a second step named from the first step's answers (readInTwo).
export const readOnServer = async <T extends unknown[]>(screen: string, paths: string[], more?: (data: unknown[]) => string[]): Promise<ServerData<T> | null> => {
  await connection();
  const accessToken = (await cookies()).get(SessionCookie.Access)?.value;
  const options = accessToken && { apiBase: appConfig.apiInternalUrl, accessToken, visitor: await forwardedVisitor(), timeoutMs: appConfig.serverReadTimeoutMs };
  const outcome: ServerReadOutcome = options
    ? more
      ? await readInTwo(paths, more, options)
      : await readAll(paths, options)
    : { ok: false, reason: FallbackReason.NoCookie, path: "-", status: null };
  console.info(serverReadLine(screen, outcome));
  if (!outcome.ok) return null;
  return { token: crypto.randomUUID(), readAt: Date.now(), data: outcome.data as T };
};

// The signed-in account for the app's frame (menu, name, role), read once
// per request: React's cache() shares it within this request only.
export const readSession = cache(async (): Promise<ServerData<SignedInAccount> | null> => {
  const read = await readOnServer<[SignedInAccount]>("session", [AUTH_API.ME]);
  return read && { ...read, data: read.data[0] };
});

// When this request was rendered: "now" for a screen the web server couldn't
// read (fallback), so its first render on the server and in the browser
// agree (doc 10 §8.11, "Values relative to now"). A server component renders
// once per request, so reading the clock here is not a render impurity.
export const renderedAt = () => Date.now();
