import { NextRequest, NextResponse } from "next/server";
import { AUTH_QUERY_KEYS, PLATFORM_PREFIX, PROTECTED_PREFIXES, ROUTES } from "@/constants/auth";
import { contentSecurityPolicy, newNonce, securityHeaders } from "@/lib/security";
import { SecurityHeaderOptions } from "@/types/shared";
import { HomeHint, SessionHintCookie } from "@/utils/enum";

const CSP_HEADER = "Content-Security-Policy";

// Visitors without a session are sent to sign in before a signed-in page
// loads, rather than after its first API call fails. This is only an
// optimistic check on the non-httpOnly hint cookie: the API checks the real
// session on every request.
//
// Every response also gets the security headers, and every page a fresh CSP
// nonce: Next reads it from the request's CSP header and puts it on its own
// scripts (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md).
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const options: SecurityHeaderOptions = {
    nonce: newNonce(),
    https: (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "")) === "https",
  };

  // "/" is a real HTTP redirect. A page-level redirect() in a page rendered
  // per request happens in the browser instead, and the browser's router then
  // remembers "/dashboard → sign-in" and sends the user back there after
  // signing in.
  if (pathname === ROUTES.HOME) {
    // A sales rep's home is Today; an Owner/Admin's is the dashboard.
    const home = request.cookies.get(SessionHintCookie.Home)?.value === HomeHint.Today ? ROUTES.TODAY : ROUTES.DASHBOARD;
    return withSecurityHeaders(NextResponse.redirect(new URL(home, request.url)), options);
  }

  if (pathname.startsWith(PLATFORM_PREFIX) && pathname !== ROUTES.PLATFORM_LOGIN) {
    if (!request.cookies.has(SessionHintCookie.PlatformAdmin)) {
      return withSecurityHeaders(NextResponse.redirect(new URL(ROUTES.PLATFORM_LOGIN, request.url)), options);
    }
  }

  if (PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    if (!request.cookies.has(SessionHintCookie.User)) {
      const signIn = new URL(ROUTES.SIGN_IN, request.url);
      signIn.searchParams.set(AUTH_QUERY_KEYS.REDIRECT_TO, `${pathname}${search}`);
      return withSecurityHeaders(NextResponse.redirect(signIn), options);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_HEADER, contentSecurityPolicy(options));
  return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), options);
}

function withSecurityHeaders(response: NextResponse, options: SecurityHeaderOptions): NextResponse {
  response.headers.set(CSP_HEADER, contentSecurityPolicy(options));
  for (const [name, value] of securityHeaders(options)) response.headers.set(name, value);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|assets/).*)"],
};
