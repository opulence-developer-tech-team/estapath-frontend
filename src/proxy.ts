import { NextRequest, NextResponse } from "next/server";
import { AUTH_QUERY_KEYS, PLATFORM_PREFIX, PROTECTED_PREFIXES, ROUTES } from "@/constants/auth";
import { SessionHintCookie } from "@/utils/enum";

// Visitors without a session are sent to sign in before a signed-in page
// loads, rather than after its first API call fails. This is only an
// optimistic check on the non-httpOnly hint cookie: the API checks the real
// session on every request.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith(PLATFORM_PREFIX) && pathname !== ROUTES.PLATFORM_LOGIN) {
    if (!request.cookies.has(SessionHintCookie.PlatformAdmin)) {
      return withSecurityHeaders(NextResponse.redirect(new URL(ROUTES.PLATFORM_LOGIN, request.url)));
    }
  }

  if (PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    if (!request.cookies.has(SessionHintCookie.User)) {
      const signIn = new URL(ROUTES.SIGN_IN, request.url);
      signIn.searchParams.set(AUTH_QUERY_KEYS.REDIRECT_TO, `${pathname}${search}`);
      return withSecurityHeaders(NextResponse.redirect(signIn));
    }
  }

  return withSecurityHeaders(NextResponse.next());
}

// No framing (clickjacking), no type sniffing, no referrer leaking tokens
// from invitation links.
function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
