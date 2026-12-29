import http from "node:http";
import { AddressInfo } from "node:net";
import path from "node:path";
import { Browser, chromium, Page } from "@playwright/test";
import { build } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// What src/lib/axios.ts promises every screen (18 Part A3, correction 6),
// checked in a real browser against a real server on another origin. Written
// and passed on axios first; the replacement must pass it unchanged. The
// limits are waited for in full, so this file takes about 35 seconds.

type Requests = typeof import("@/lib/axios");
type Config = Record<string, unknown> & { file?: { name: string; type: string; bytes: number[] }; cancelAfter?: number };
interface ISent {
  ok: boolean;
  ms: number;
  status?: number;
  data?: unknown;
  code?: string;
}
interface ISeen {
  method: string;
  path: string;
  query: Record<string, string>;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  at: number;
}

let api: http.Server;
let site: http.Server;
let browser: Browser;
let page: Page;
const seen: ISeen[] = [];
// Each test asks under its own path, so they can run side by side.
const asked = (part: string) => seen.filter((request) => request.path.includes(part) && request.method !== "OPTIONS");

const listen = (server: http.Server) => new Promise<string>((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://localhost:${(server.address() as AddressInfo).port}`)));
const json = (res: http.ServerResponse, status: number, body: unknown, headers: http.OutgoingHttpHeaders = {}) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...headers });
  res.end(JSON.stringify(body));
};

// The first answer to each path can differ from the later ones.
const answer = (request: ISeen, res: http.ServerResponse) => {
  const times = asked(request.path).length;
  const { path: at } = request;
  if (at.endsWith("/auth/refresh")) {
    // Each session kind and test has its own kind of refresh, by the cookie.
    const kind = /refresh=(\w+)/.exec(request.headers.cookie ?? "")?.[1];
    setTimeout(() => (kind === "conflict" ? json(res, 409, {}) : kind === "over" ? json(res, 401, { description: "Over" }) : json(res, 200, {})), 100);
    return;
  }
  if (at.includes("/expired")) return times > 1 && !at.includes("always") ? json(res, 200, { at }) : json(res, 401, { description: "Sign in" });
  if (at.includes("/auth/login")) return json(res, 401, { description: "Wrong password" });
  if (at.includes("/busy-once")) return times > 1 ? json(res, 200, { times }) : json(res, 503, { description: "Busy" });
  if (at.includes("/busy")) return json(res, 503, { description: "Busy" });
  if (at.includes("/drop")) return res.destroy();
  if (at.includes("/silent")) return;
  // The headers at once, half of the body, and never the rest.
  if (at.includes("/half")) {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Length": 1000 });
    return res.write('{"a":');
  }
  // Slower than the usual limit, quicker than a money write's.
  if (at.includes("/slow")) return void setTimeout(() => json(res, 201, { saved: true }), 17_000);
  if (at.includes("/file")) {
    res.writeHead(200, { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="a.pdf"' });
    return res.end(Buffer.from([0, 255, 37, 80, 68, 70, 128]));
  }
  if (at.includes("/csv")) {
    res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="buyers.csv"' });
    return res.end("\ufeffName,Phone\nAda,0803");
  }
  if (at.includes("html")) {
    res.writeHead(at.includes("bad") ? 502 : 200, { "Content-Type": "text/html" });
    return res.end("<h1>Bad gateway</h1>");
  }
  if (at.includes("/empty")) return void res.writeHead(204).end();
  if (at.includes("/refused")) return json(res, 422, { message: "error", description: "Not a phone number", data: { field: "phone" } });
  if (at.includes("/cookie")) return json(res, 200, {}, { "Set-Cookie": "seen=yes; Path=/; HttpOnly" });
  return json(res, 200, { message: "success", data: { name: "Ada" } });
};

const start = async () => {
  api = http.createServer((req, res) => {
    const url = new URL(req.url!, "http://localhost");
    // Chrome itself sends a request again when a kept connection was closed
    // under it, a write too (the Idempotency-Key is for that). A connection for
    // each request leaves only what our own code repeats.
    res.setHeader("Connection", "close");
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "content-type,idempotency-key");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE");
    res.setHeader("Access-Control-Expose-Headers", "Content-Disposition");
    const parts: Buffer[] = [];
    req.on("data", (part: Buffer) => parts.push(part));
    req.on("end", () => {
      const request = { method: req.method!, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: req.headers, body: Buffer.concat(parts), at: Date.now() };
      seen.push(request);
      if (req.method === "OPTIONS") res.writeHead(204).end();
      else answer(request, res);
    });
  });
  const apiUrl = await listen(api);
  const root = path.resolve(__dirname, "../..");
  const built = await build({
    configFile: false,
    logLevel: "error",
    root,
    resolve: { alias: { "@": path.join(root, "src") } },
    define: { "process.env.NEXT_PUBLIC_API_URL": JSON.stringify(apiUrl), "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    build: { write: false, minify: false, lib: { entry: "src/lib/axios.ts", formats: ["iife"], name: "requests" } },
  });
  const { output } = (Array.isArray(built) ? built[0] : built) as { output: { code: string }[] };
  site = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": req.url === "/app.js" ? "text/javascript" : "text/html" });
    res.end(req.url === "/app.js" ? output[0].code : '<!doctype html><script src="/app.js"></script>');
  });
  const siteUrl = await listen(site);
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.goto(siteUrl);
};

beforeAll(start, 60_000);
afterAll(async () => {
  await browser?.close();
  for (const server of [api, site]) {
    server?.closeAllConnections();
    server?.close();
  }
});

// Sends a request in the page, and says what a screen would see of it.
const send = (config: Config, on = page): Promise<ISent> =>
  on.evaluate(async (given) => {
    const { default: axios, isTimeout, isUnavailable, isAxiosError } = (window as unknown as { requests: Requests }).requests;
    const { file, cancelAfter, ...rest } = given;
    const request: Record<string, unknown> = { ...rest };
    if (file) request.data = new File([new Uint8Array(file.bytes)], file.name, { type: file.type });
    if (cancelAfter !== undefined) {
      const leaving = new AbortController();
      request.signal = leaving.signal;
      setTimeout(() => leaving.abort(), cancelAfter);
    }
    const shown = async (data: unknown) => (data instanceof Blob ? { type: data.type, bytes: [...new Uint8Array(await data.arrayBuffer())] } : data);
    const from = Date.now();
    try {
      const res = await axios.request(request);
      return { ok: true, status: res.status, data: await shown(res.data), disposition: res.headers["content-disposition"], ms: Date.now() - from };
    } catch (caught) {
      const error = caught as { code?: string; response?: { status: number; data: unknown }; config?: { url?: string } };
      return {
        ok: false, known: isAxiosError(error), code: error.code, status: error.response?.status, data: await shown(error.response?.data),
        url: error.config?.url, timeout: isTimeout(error), unavailable: isUnavailable(error), ms: Date.now() - from,
      };
    }
  }, config);
const get = (url: string, more: Config = {}) => send({ url, method: "GET", ...more });
const post = (url: string, more: Config = {}) => send({ url, method: "POST", ...more });

describe("a request and its answer", () => {
  it("adds to what an address already asks, and leaves out what isn't set", async () => {
    await send({ url: "/query/both?repId=ada", params: { after: "3_a b+c&d", empty: undefined } });
    expect(asked("/query/both")[0].query).toEqual({ repId: "ada", after: "3_a b+c&d" });
    await send({ url: "/query/none", params: {} });
    expect(asked("/query/none")[0].query).toEqual({});
  });
  it("reads JSON, with the parameters that have a value, and asks for JSON", async () => {
    expect(await get("/api/v1/read", { params: { search: "Ada & Co +234", limit: 25, stage: undefined, none: null, isOpen: false }, headers: { "Content-Type": "application/json" } })).toMatchObject({ ok: true, status: 200, data: { data: { name: "Ada" } } });
    const [request] = asked("/api/v1/read");
    expect(request.query).toEqual({ search: "Ada & Co +234", limit: "25", isOpen: "false" });
    expect(request.headers.accept).toContain("application/json");
    expect(request.body).toHaveLength(0);
  });

  it("sends the session's cookies, to another origin too", async () => {
    await get("/api/v1/cookie");
    await post("/api/v1/after-cookie", { data: { a: 1 }, headers: { "Content-Type": "application/json" } });
    expect(asked("/after-cookie")[0].headers.cookie).toContain("seen=yes");
  });

  it("writes JSON with its own headers, in every method; a write with nothing to say has no body", async () => {
    const data = { name: "Ñgọzi", amountMinor: 150, nothing: undefined, none: null };
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) await send({ url: `/api/v1/write/${method}`, method, data, headers: { "Content-Type": "application/json", "Idempotency-Key": "k".repeat(20) } });
    const requests = asked("/api/v1/write/");
    expect(requests.map((request) => request.method)).toEqual(["POST", "PATCH", "PUT", "DELETE"]);
    for (const request of requests) {
      expect(JSON.parse(request.body.toString("utf8"))).toEqual({ name: "Ñgọzi", amountMinor: 150, none: null });
      expect(request.headers["content-type"]).toContain("application/json");
      expect(request.headers["idempotency-key"]).toBe("k".repeat(20));
    }
    await post("/api/v1/nothing", { headers: { "Content-Type": "application/json" } });
    expect(asked("/api/v1/nothing")[0].body).toHaveLength(0);
  });

  it("sends a photo, a receipt and a chat byte for byte, with their type", async () => {
    const files = [
      { name: "gate.jpg", type: "image/jpeg", bytes: [255, 216, 255, 0, 1, 128] },
      { name: "slip.png", type: "image/png", bytes: [137, 80, 78, 71, 0, 255] },
      { name: "chat.txt", type: "application/octet-stream", bytes: [...Buffer.from("[05/12/2026] Ada: ₦500\n")] },
    ];
    for (const file of files) await post(`/api/v1/upload/${file.name}`, { file, params: { name: file.name }, headers: { "Content-Type": file.type } });
    for (const file of files) {
      const [request] = asked(`/upload/${file.name}`);
      expect([...request.body]).toEqual(file.bytes);
      expect(request.headers["content-type"]).toBe(file.type);
      expect(request.query).toEqual({ name: file.name });
    }
  });

  it("gives a file as a file, and its name's header", async () => {
    expect(await get("/api/v1/file", { responseType: "blob" })).toMatchObject({ ok: true, data: { type: "application/pdf", bytes: [0, 255, 37, 80, 68, 70, 128] }, disposition: 'attachment; filename="a.pdf"' });
  });

  it("gives an answer that isn't JSON as text, and an empty one as nothing", async () => {
    expect((await get("/api/v1/csv")).data).toBe("Name,Phone\nAda,0803");
    expect((await get("/api/v1/html")).data).toBe("<h1>Bad gateway</h1>");
    expect(await get("/api/v1/empty")).toMatchObject({ ok: true, status: 204, data: "" });
  });
});

describe("what a failure says", () => {
  it("a refusal: its status, its words and what was asked", async () => {
    expect(await post("/api/v1/refused", { data: {} })).toMatchObject({ ok: false, known: true, status: 422, data: { description: "Not a phone number", data: { field: "phone" } }, url: "/api/v1/refused", timeout: false, unavailable: false });
    expect(asked("/refused")).toHaveLength(1);
  });

  it("a proxy's own page is a failure too, not a crash", async () => {
    expect(await post("/api/v1/bad-html")).toMatchObject({ ok: false, known: true, status: 502, unavailable: false });
  });

  it("a cancelled request ends at once, is not repeated, and isn't \"unavailable\"", async () => {
    const res = await get("/api/v1/silent/cancelled", { cancelAfter: 100 });
    expect(res).toMatchObject({ ok: false, unavailable: false, timeout: false });
    expect(res.status).toBeUndefined();
    expect(res.ms).toBeLessThan(1000);
    // Cancelled while the body is on its way.
    expect(await get("/api/v1/half/cancelled", { cancelAfter: 200, responseType: "blob" })).toMatchObject({ ok: false, unavailable: false, timeout: false });
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(asked("cancelled")).toHaveLength(2);
  });
});

describe("a GET is asked once more when the service was away; a write never is", () => {
  it("after a 503, a second later", async () => {
    expect(await get("/api/v1/busy-once")).toMatchObject({ ok: true, data: { times: 2 } });
    const [first, second] = asked("/busy-once");
    expect(second.at - first.at).toBeGreaterThanOrEqual(950);
    expect(await get("/api/v1/busy/read")).toMatchObject({ ok: false, status: 503, unavailable: true, data: { description: "Busy" } });
    expect(asked("/busy/read")).toHaveLength(2);
  });

  it("after a lost connection", async () => {
    expect(await get("/api/v1/drop/read")).toMatchObject({ ok: false, known: true, code: "ERR_NETWORK", unavailable: true, timeout: false });
    expect(asked("/drop/read")).toHaveLength(2);
  });

  it("never a write, whatever happened to it", async () => {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) {
      expect(await send({ url: `/api/v1/busy/${method}`, method, data: {} })).toMatchObject({ ok: false, status: 503, unavailable: true });
      expect(asked(`/busy/${method}`)).toHaveLength(1);
    }
    expect(await post("/api/v1/drop/write", { data: {} })).toMatchObject({ ok: false, code: "ERR_NETWORK", unavailable: true });
    expect(asked("/drop/write")).toHaveLength(1);
  });
});

describe("a session that needs refreshing", () => {
  // Each in its own tab and session, so that refreshes can be counted.
  const session = async (kind: string) => {
    const context = await browser.newContext();
    await context.addCookies([{ name: "refresh", value: kind, url: `http://localhost:${(api.address() as AddressInfo).port}` }]);
    const tab = await context.newPage();
    await tab.goto(page.url());
    return tab;
  };
  const refreshes = (kind: string) => asked("/auth/refresh").filter((request) => request.headers.cookie?.includes(`refresh=${kind}`));

  it("one refresh for many 401s together, then each is asked again, a write too", async () => {
    const tab = await session("many");
    const all = await Promise.all([1, 2, 3, 4, 5].map((index) => send({ url: `/api/v1/expired/${index}`, method: index === 5 ? "POST" : "GET", ...(index === 5 && { data: { a: 1 } }) }, tab)));
    expect(all.every((res) => res.ok)).toBe(true);
    expect(refreshes("many").map((request) => [request.method, request.path])).toEqual([["POST", "/api/v1/auth/refresh"]]);
    const [, again] = asked("/expired/5");
    expect(JSON.parse(again.body.toString())).toEqual({ a: 1 });
  });

  it("a 409 on refresh means another tab did it: asked again", async () => {
    const tab = await session("conflict");
    expect(await send({ url: "/api/v1/expired/conflict", method: "GET" }, tab)).toMatchObject({ ok: true });
    expect(refreshes("conflict")).toHaveLength(1);
  });

  it("a refresh that fails gives the first 401, once; one that keeps failing isn't tried for ever", async () => {
    const over = await session("over");
    expect(await send({ url: "/api/v1/expired/over", method: "GET" }, over)).toMatchObject({ ok: false, status: 401, data: { description: "Sign in" }, url: "/api/v1/expired/over" });
    expect(asked("/expired/over")).toHaveLength(1);
    expect(refreshes("over")).toHaveLength(1);
    const tab = await session("fine");
    expect(await send({ url: "/api/v1/expired/always", method: "GET" }, tab)).toMatchObject({ ok: false, status: 401 });
    expect(asked("/expired/always")).toHaveLength(2);
    expect(refreshes("fine")).toHaveLength(1);
  });

  it("a wrong password isn't a session to refresh; the console has its own refresh", async () => {
    const tab = await session("none");
    expect(await send({ url: "/api/v1/auth/login", method: "POST", data: {} }, tab)).toMatchObject({ ok: false, status: 401, data: { description: "Wrong password" } });
    expect(refreshes("none")).toHaveLength(0);
    expect(await send({ url: "/api/v1/platform-admin/expired", method: "GET" }, tab)).toMatchObject({ ok: true });
    expect(refreshes("none").map((request) => request.path)).toEqual(["/api/v1/platform-admin/auth/refresh"]);
  });
});

// Waited for in full, side by side.
it("the limits: 15 seconds, or 30 for a money write, with the answer's download included", async () => {
  const money = { timeout: 30_000, data: {} };
  const [read, half, write, halfWrite, slow, slowMoney, silentMoney] = await Promise.all([
    get("/api/v1/silent/read"),
    get("/api/v1/half/file", { responseType: "blob" }),
    post("/api/v1/silent/write", { data: {} }),
    post("/api/v1/half/write", { data: {} }),
    post("/api/v1/slow/write", { data: {} }),
    post("/api/v1/slow/money", money),
    post("/api/v1/silent/money", money),
  ]);
  const between = (ms: number, low: number) => {
    expect(ms).toBeGreaterThanOrEqual(low - 100);
    expect(ms).toBeLessThan(low + 2500);
  };
  for (const res of [read, half, write, halfWrite, slow, silentMoney]) expect(res).toMatchObject({ ok: false, known: true, timeout: true, unavailable: true });
  // A read is asked twice, a second apart.
  between(read.ms, 31_000);
  between(half.ms, 31_000);
  for (const res of [write, halfWrite, slow]) between(res.ms, 15_000);
  between(silentMoney.ms, 30_000);
  expect(slowMoney).toMatchObject({ ok: true, status: 201, data: { saved: true } });
  expect([asked("/silent/read").length, asked("/half/file").length, asked("/silent/write").length, asked("/slow/money").length]).toEqual([2, 2, 1, 1]);
}, 60_000);
