import { afterEach, describe, expect, it, vi } from "vitest";

// P1-SEC: the web app's CSP and security headers, as production and
// development build them.

const load = async (isProduction: boolean) => {
  vi.resetModules();
  vi.doMock("@/lib/config", () => ({
    default: { apiUrl: "https://api.estapath.example", isProduction },
  }));
  return import("@/lib/security");
};

const directive = (csp: string, name: string) => csp.split("; ").find((part) => part.startsWith(`${name} `)) ?? "";

afterEach(() => {
  vi.doUnmock("@/lib/config");
});

describe("Content-Security-Policy in production", () => {
  it("allows scripts only with this request's nonce, and never inline or eval", async () => {
    const { contentSecurityPolicy } = await load(true);
    const csp = contentSecurityPolicy({ nonce: "abc123", https: true });
    const scripts = directive(csp, "script-src");
    expect(scripts).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(directive(csp, "style-src")).toBe("style-src 'self' 'nonce-abc123'");
  });

  it("lets the browser call only this site and the API, and be framed by no one", async () => {
    const { contentSecurityPolicy } = await load(true);
    const csp = contentSecurityPolicy({ nonce: "n", https: true });
    expect(directive(csp, "connect-src")).toBe("connect-src 'self' https://api.estapath.example");
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "default-src")).toBe("default-src 'self'");
  });

  it("upgrades insecure requests only over HTTPS", async () => {
    const { contentSecurityPolicy } = await load(true);
    expect(contentSecurityPolicy({ nonce: "n", https: true })).toContain("upgrade-insecure-requests");
    expect(contentSecurityPolicy({ nonce: "n", https: false })).not.toContain("upgrade-insecure-requests");
  });

  it("gives every request a different nonce", async () => {
    const { newNonce } = await load(true);
    expect(new Set(Array.from({ length: 50 }, newNonce)).size).toBe(50);
  });
});

describe("Content-Security-Policy in development", () => {
  it("adds only what React's dev tools need: eval and inline styles, never inline scripts", async () => {
    const { contentSecurityPolicy } = await load(false);
    const csp = contentSecurityPolicy({ nonce: "n", https: false });
    expect(directive(csp, "script-src")).toBe("script-src 'self' 'nonce-n' 'strict-dynamic' 'unsafe-eval'");
    expect(directive(csp, "style-src")).toBe("style-src 'self' 'unsafe-inline'");
  });
});

describe("other security headers", () => {
  it("turns off camera, microphone and location, and isolates the window", async () => {
    const { securityHeaders } = await load(true);
    const headers = Object.fromEntries(securityHeaders({ nonce: "n", https: true }));
    expect(headers["Permissions-Policy"]).toContain("camera=()");
    expect(headers["Permissions-Policy"]).toContain("microphone=()");
    expect(headers["Permissions-Policy"]).toContain("geolocation=()");
    expect(headers["Cross-Origin-Opener-Policy"]).toBe("same-origin");
    expect(headers["X-Frame-Options"]).toBe("DENY");
    expect(headers["Referrer-Policy"]).toBe("no-referrer");
  });

  it("sends HSTS in production over HTTPS only", async () => {
    const production = await load(true);
    expect(Object.fromEntries(production.securityHeaders({ nonce: "n", https: true }))["Strict-Transport-Security"]).toBe(
      "max-age=31536000; includeSubDomains"
    );
    expect(Object.fromEntries(production.securityHeaders({ nonce: "n", https: false }))["Strict-Transport-Security"]).toBeUndefined();
    const development = await load(false);
    expect(Object.fromEntries(development.securityHeaders({ nonce: "n", https: true }))["Strict-Transport-Security"]).toBeUndefined();
  });
});
