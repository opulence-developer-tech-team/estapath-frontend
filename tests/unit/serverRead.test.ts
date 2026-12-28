import http from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pathShape, readAll, readInTwo, serverReadLine, visitorAddress } from "@/lib/serverRead";
import { SessionCookie } from "@/utils/enum";
import { CallerAgent, FallbackReason } from "@/utils/serverEnum";

// Doc 10 §8.5 and §8.6: the web server's read of a screen's data, against
// real HTTP servers on this machine (not a fake fetch).

// A made-up token in the access cookie's shape ({"alg":"HS256"}.{"sub":"test"}.
// "signature"), built here so no JWT-looking literal sits in the source.
const part = (text: string) => Buffer.from(text).toString("base64url");
const TOKEN = [part('{"alg":"HS256"}'), part('{"sub":"test"}'), part("signature")].join(".");

interface Seen {
  path: string;
  headers: http.IncomingHttpHeaders;
}

const listen = async (handler: http.RequestListener) => {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
};

let api: Awaited<ReturnType<typeof listen>>;
let elsewhere: Awaited<ReturnType<typeof listen>>;
const apiSeen: Seen[] = [];
const elsewhereSeen: Seen[] = [];

beforeAll(async () => {
  elsewhere = await listen((req, res) => {
    elsewhereSeen.push({ path: req.url ?? "", headers: req.headers });
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ data: { stolen: true } }));
  });
  api = await listen((req, res) => {
    apiSeen.push({ path: req.url ?? "", headers: req.headers });
    const path = req.url ?? "";
    const json = (status: number, body: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (path === "/api/v1/one") return json(200, { data: { n: 1 } });
    if (path === "/api/v1/two") return json(200, { data: { n: 2 } });
    if (path === "/api/v1/missing") return json(404, { description: "Not found" });
    if (path === "/api/v1/expired") return json(401, { description: "Not authenticated" });
    if (path === "/api/v1/broken") return json(500, {});
    if (path === "/api/v1/not-json") return res.writeHead(200, { "Content-Type": "text/html" }).end("<html></html>");
    if (path === "/api/v1/moved") return res.writeHead(302, { Location: `${elsewhere.base}/steal` }).end();
    if (path === "/api/v1/slow") return void setTimeout(() => json(200, { data: { late: true } }), 1_500);
    if (path === "/api/v1/drop") return req.socket.destroy();
    return json(404, {});
  });
});

afterAll(async () => {
  await new Promise((resolve) => api.server.close(resolve));
  await new Promise((resolve) => elsewhere.server.close(resolve));
});

const options = (overrides: Partial<Parameters<typeof readAll>[1]> = {}) => ({ apiBase: api.base, accessToken: TOKEN, visitor: "203.0.113.9", timeoutMs: 800, ...overrides });

describe("readAll", () => {
  it("sends only the access cookie, the web server's name and the visitor's address, to the API only", async () => {
    apiSeen.length = 0;
    const outcome = await readAll(["/one", "/two"], options());
    expect(outcome).toEqual({ ok: true, data: [{ n: 1 }, { n: 2 }] });
    expect(apiSeen).toHaveLength(2);
    for (const seen of apiSeen) {
      expect(seen.headers.cookie).toBe(`${SessionCookie.Access}=${TOKEN}`);
      expect(seen.headers["user-agent"]).toBe(CallerAgent.WebServer);
      expect(seen.headers["x-forwarded-for"]).toBe("203.0.113.9");
      expect(seen.headers.authorization).toBeUndefined();
    }
  });

  it("never follows a redirect: the other server gets nothing", async () => {
    elsewhereSeen.length = 0;
    const outcome = await readAll(["/moved"], options());
    expect(outcome).toMatchObject({ ok: false, reason: FallbackReason.Redirect, status: 302 });
    expect(elsewhereSeen).toHaveLength(0);
  });

  it("gives all of a screen's data or none: one failure among several falls back", async () => {
    expect(await readAll(["/one", "/missing", "/two"], options())).toEqual({ ok: false, reason: FallbackReason.Status, path: "/api/v1/missing", status: 404 });
    expect(await readAll(["/one", "/broken"], options())).toMatchObject({ ok: false, reason: FallbackReason.Status, status: 500 });
    expect(await readAll(["/expired"], options())).toMatchObject({ ok: false, reason: FallbackReason.Status, status: 401 });
  });

  it("lets the other reads finish when one fails: stopping one in flight left the page's response open", async () => {
    const signals: AbortSignal[] = [];
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      signals.push(init!.signal!);
      if (String(input).endsWith("/refused")) return new Response("{}", { status: 403 });
      await new Promise((resolve) => setTimeout(resolve, 50));
      return new Response(JSON.stringify({ data: { ok: true } }), { status: 200 });
    }) as typeof fetch;
    expect(await readAll(["/refused", "/market"], options({ fetchImpl }))).toMatchObject({ ok: false, reason: FallbackReason.Status, status: 403 });
    expect(signals.map((signal) => signal.aborted)).toEqual([false, false]);
  });

  it("stops waiting after the timeout", async () => {
    const started = Date.now();
    expect(await readAll(["/one", "/slow"], options({ timeoutMs: 300 }))).toMatchObject({ ok: false, reason: FallbackReason.Timeout, path: "/api/v1/slow", status: null });
    expect(Date.now() - started).toBeLessThan(1_200);
  });

  it("falls back when the API is down or drops the connection", async () => {
    expect(await readAll(["/one"], options({ apiBase: "http://127.0.0.1:9" }))).toMatchObject({ ok: false, reason: FallbackReason.Network });
    expect(await readAll(["/drop"], options())).toMatchObject({ ok: false, reason: FallbackReason.Network });
  });

  it("falls back on an answer that isn't the API's JSON", async () => {
    expect(await readAll(["/not-json"], options())).toMatchObject({ ok: false, reason: FallbackReason.BadAnswer, status: 200 });
  });

  it("sends nothing when the cookie doesn't look like a token", async () => {
    apiSeen.length = 0;
    expect(await readAll(["/one"], options({ accessToken: "a\r\nX-Injected: 1" }))).toMatchObject({ ok: false, reason: FallbackReason.NoCookie });
    expect(apiSeen).toHaveLength(0);
  });

  it("passes no address when there is none", async () => {
    apiSeen.length = 0;
    await readAll(["/one"], options({ visitor: null }));
    expect(apiSeen[0].headers["x-forwarded-for"]).toBeUndefined();
  });
});

// The buyer's page: what else to read depends on the first answers (its
// estates, its campaign). One budget for both steps, all or none.
describe("readInTwo", () => {
  it("reads the second step from the first's answers, and gives both in order", async () => {
    apiSeen.length = 0;
    const outcome = await readInTwo(["/one"], (data) => ((data[0] as { n: number }).n === 1 ? ["/two"] : []), options());
    expect(outcome).toEqual({ ok: true, data: [{ n: 1 }, { n: 2 }] });
    expect(apiSeen.map((seen) => seen.path)).toEqual(["/api/v1/one", "/api/v1/two"]);
  });

  it("makes no second call when nothing more is needed", async () => {
    apiSeen.length = 0;
    expect(await readInTwo(["/one", "/two"], () => [], options())).toEqual({ ok: true, data: [{ n: 1 }, { n: 2 }] });
    expect(apiSeen).toHaveLength(2);
  });

  it("falls back when either step fails", async () => {
    apiSeen.length = 0;
    expect(await readInTwo(["/missing"], () => ["/two"], options())).toMatchObject({ ok: false, reason: FallbackReason.Status, status: 404 });
    expect(apiSeen.map((seen) => seen.path)).toEqual(["/api/v1/missing"]);
    expect(await readInTwo(["/one"], () => ["/broken"], options())).toMatchObject({ ok: false, reason: FallbackReason.Status, status: 500 });
  });

  it("shares one time budget between the two steps", async () => {
    // Each step alone fits 1.2 s; together they don't (1.5 s + 1.5 s).
    const started = Date.now();
    const outcome = await readInTwo(["/slow"], () => ["/slow"], options({ timeoutMs: 2_000 }));
    expect(outcome).toMatchObject({ ok: false, reason: FallbackReason.Timeout });
    expect(Date.now() - started).toBeLessThan(2_600);
  });
});

describe("visitorAddress", () => {
  it("takes only the rightmost entry, the one the trusted proxy added", () => {
    expect(visitorAddress("1.2.3.4, 5.6.7.8, 203.0.113.9")).toBe("203.0.113.9");
    expect(visitorAddress("203.0.113.9")).toBe("203.0.113.9");
    expect(visitorAddress(" 2001:db8::1 ")).toBe("2001:db8::1");
  });

  it("passes on nothing that isn't an address", () => {
    expect(visitorAddress(null)).toBeNull();
    expect(visitorAddress("")).toBeNull();
    expect(visitorAddress("1.2.3.4, evil.example")).toBeNull();
    expect(visitorAddress("1.2.3.4:80")).toBeNull();
  });
});

describe("the log line", () => {
  it("has the result, reason, screen, path and status only", () => {
    expect(serverReadLine("dashboard", { ok: true, data: [{ name: "Ada Obi", balanceMinor: 100 }] })).toBe("[server data] server data used - screen: [dashboard] - status: [200]");
    const line = serverReadLine("a sale", { ok: false, reason: FallbackReason.Status, path: "/api/v1/sales/:id", status: 404 });
    expect(line).toBe("[server data] fallback - reason: [status] - screen: [a sale] - path: [/api/v1/sales/:id] - status: [404]");
  });

  it("never holds a token, a cookie, an address or an id", async () => {
    const outcome = await readAll(["/missing?buyerId=0123456789abcdef01234567"], options());
    const line = serverReadLine("a buyer", outcome);
    for (const secret of [TOKEN, SessionCookie.Access, "203.0.113.9", "0123456789abcdef01234567", "buyerId"]) expect(line).not.toContain(secret);
    expect(pathShape("/sales/0123456789abcdef01234567/payments?x=1")).toBe("/sales/:id/payments");
  });
});
