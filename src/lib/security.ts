import appConfig from "@/lib/config";
import { SecurityHeaderOptions } from "@/types/shared";

// The web app's security headers (P1-SEC), set by src/proxy.ts on every page.

// A fresh, unguessable value per request: only scripts carrying it may run.
export const newNonce = () => btoa(crypto.randomUUID());

/**
 * Strict CSP. Scripts need this request's nonce ('strict-dynamic' lets them
 * load Next's own chunks); there is no 'unsafe-inline' for scripts.
 * Development adds 'unsafe-eval', which React needs there for its error
 * overlay, and inline styles for the dev tools. The browser may only call the
 * API (connect-src), and no one may frame the app.
 */
export const contentSecurityPolicy = ({ nonce, https }: SecurityHeaderOptions) => {
  const dev = !appConfig.isProduction;
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    // The public estate page's photos are served by the API (10 December).
    `img-src 'self' data: blob: ${new URL(appConfig.apiUrl).origin}`,
    "font-src 'self'",
    `connect-src 'self' ${new URL(appConfig.apiUrl).origin}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ];
  // Only over HTTPS: on http://localhost it would turn API calls into https.
  if (https) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
};

// Headers on every page, besides the CSP.
export const securityHeaders = ({ https }: SecurityHeaderOptions): [string, string][] => [
  ["X-Frame-Options", "DENY"],
  ["X-Content-Type-Options", "nosniff"],
  // Invitation links carry a token: never send the address on.
  ["Referrer-Policy", "no-referrer"],
  ["Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"],
  ["Cross-Origin-Opener-Policy", "same-origin"],
  // Production over HTTPS only, so a production-mode run on http://localhost
  // can't pin a developer's browser to HTTPS for localhost.
  ...(appConfig.isProduction && https
    ? ([["Strict-Transport-Security", "max-age=31536000; includeSubDomains"]] as [string, string][])
    : []),
];
