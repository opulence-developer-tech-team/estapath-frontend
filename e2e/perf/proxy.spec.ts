import { execFileSync } from "node:child_process";
import http from "node:http";
import { AddressInfo } from "node:net";
import path from "node:path";
import zlib from "node:zlib";
import { expect, test } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Doc 18 §A3, correction 8: what the proxy in front of both servers must
// keep. First the proxy alone, in front of a server made for the question;
// then the production stack itself.
//   WALKTHROUGH_MODE=production npm run perf:pages -- --project=proxy

const docker = (...args: string[]) => execFileSync("docker", args, { cwd: WALKTHROUGH.backendPath, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface IAnswer {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
  // When each piece came, from the moment of asking.
  pieces: { at: number; text: string }[];
}
const ask = (url: string, options: http.RequestOptions = {}, body?: Buffer) =>
  new Promise<IAnswer>((resolve, reject) => {
    const from = Date.now();
    const request = http.request(url, options, (res) => {
      const parts: Buffer[] = [];
      const pieces: IAnswer["pieces"] = [];
      res.on("data", (part: Buffer) => {
        parts.push(part);
        pieces.push({ at: Date.now() - from, text: part.toString("latin1") });
      });
      res.on("end", () => resolve({ status: res.statusCode!, headers: res.headers, body: Buffer.concat(parts), pieces }));
      res.on("error", reject);
    });
    request.on("error", reject);
    request.end(body);
  });

test.describe("the proxy alone", () => {
  const NAME = "estapath-proxy-check";
  let server: http.Server;
  let proxy = "";
  let received: { address?: string; length: number; headers: http.IncomingHttpHeaders }[] = [];

  test.beforeAll(async () => {
    server = http.createServer((req, res) => {
      let length = 0;
      req.on("data", (part: Buffer) => (length += part.length));
      req.on("end", async () => {
        received.push({ address: req.headers["x-forwarded-for"] as string, length, headers: req.headers });
        if (req.url === "/pieces") {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.write("<p>first</p>");
          await wait(1500);
          return res.end("<p>slow</p>");
        }
        if (req.url === "/slow") await wait(33_000);
        res.writeHead(200, { "Set-Cookie": ["a=1; HttpOnly; Secure", "b=2; HttpOnly"], "Content-Security-Policy": "default-src 'self'", "Content-Type": "application/json" });
        res.end("{}");
      });
    });
    // As the real servers: a quiet connection is closed after 5 seconds.
    server.keepAliveTimeout = 5000;
    await new Promise<void>((resolve) => server.listen(0, "0.0.0.0", resolve));
    const to = `host.docker.internal:${(server.address() as AddressInfo).port}`;
    docker("run", "-d", "--rm", "--name", NAME, "-p", "127.0.0.1::4000", "-e", `WEB_SERVER=${to}`, "-e", `API_SERVER=${to}`, "-v", `${path.join(WALKTHROUGH.backendPath, "config/proxy/Caddyfile")}:/etc/caddy/Caddyfile:ro`, "estapath-backend-proxy-production");
    proxy = `http://${docker("port", NAME, "4000").trim().split("\n")[0]}`;
    await expect.poll(() => ask(proxy).then((res) => res.status, () => 0), { timeout: 20_000 }).toBe(200);
  });
  test.afterAll(() => {
    docker("rm", "-f", NAME);
    server.closeAllConnections();
    server.close();
  });
  test.beforeEach(() => {
    received = [];
  });

  test("an answer in pieces isn't gathered first", async () => {
    const { pieces } = await ask(`${proxy}/pieces`);
    expect(pieces[0].text).toContain("first");
    expect(pieces[0].at).toBeLessThan(500);
    expect(pieces.at(-1)!.text).toContain("slow");
    expect(pieces.at(-1)!.at).toBeGreaterThanOrEqual(1400);
  });

  test("a made-up address is thrown away; the real one is sent", async () => {
    await ask(proxy);
    await ask(proxy, { headers: { "X-Forwarded-For": "203.0.113.9" } });
    await ask(proxy, { headers: { "X-Forwarded-For": "203.0.113.9, 198.51.100.4", Forwarded: "for=203.0.113.9" } });
    expect(received[0].address).toMatch(/^[\d.:a-f]+$/);
    expect(received.map((one) => one.address)).toEqual(Array(3).fill(received[0].address));
  });

  test("cookies and security headers pass as they are; the proxy doesn't name itself", async () => {
    const { headers } = await ask(proxy, { headers: { Cookie: "session=abc", Host: "app.example.com" } });
    expect(headers["set-cookie"]).toEqual(["a=1; HttpOnly; Secure", "b=2; HttpOnly"]);
    expect(headers["content-security-policy"]).toBe("default-src 'self'");
    expect([headers.server, headers.via]).toEqual([undefined, undefined]);
    expect(received[0].headers).toMatchObject({ cookie: "session=abc", host: "app.example.com" });
  });

  test("a large upload arrives whole, and an answer that takes 33 seconds isn't cut off", async () => {
    const [upload, slow] = await Promise.all([ask(proxy, { method: "POST" }, Buffer.alloc(30 * 1024 * 1024, 7)), ask(`${proxy}/slow`, { method: "POST" })]);
    expect([upload.status, slow.status]).toEqual([200, 200]);
    expect(received.map((one) => one.length)).toContain(30 * 1024 * 1024);
  });

  test("a save after a quiet spell is never lost to a connection that was closing", async () => {
    // Around the 5 seconds at which the server closes a quiet connection.
    const statuses = await Promise.all(
      Array.from({ length: 40 }, async (_, index) => {
        await ask(proxy, { method: "POST" });
        await wait(4600 + index * 20);
        return (await ask(proxy, { method: "POST" })).status;
      })
    );
    expect(statuses).toEqual(Array(40).fill(200));
  });
});

test.describe("the production stack behind it", () => {
  const headers = { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" };
  // Another visitor: one of the stack's own containers, with its own address.
  const askFrom = (service: string, requests: { url: string; method?: string; headers?: Record<string, string>; body?: string }[]) =>
    JSON.parse(
      docker("compose", "exec", "-T", service, "node", "-e", `(async()=>{const out=[];for(const {url,...options} of ${JSON.stringify(requests)}){const r=await fetch(url,options);await r.arrayBuffer();out.push({status:r.status,headers:Object.fromEntries(r.headers)})}console.log(JSON.stringify(out))})()`)
    ) as { status: number; headers: Record<string, string> }[];
  const API = "http://proxy-production:4000/api/v1";

  test("a page made on the server arrives in pieces, its frame first", async ({ page }) => {
    expect((await page.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers, data: { email: SEEDED.owner, password: seedPassword() } })).status()).toBe(200);
    const cookie = (await page.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; ");
    const { status, pieces } = await ask(`${WALKTHROUGH.appUrl}/buyers`, { headers: { Cookie: cookie } });
    expect(status).toBe(200);
    expect(pieces.length).toBeGreaterThan(1);
    // The frame and its placeholder, before the data's own part.
    const frame = pieces.findIndex(({ text }) => text.includes('data-testid="skeleton"'));
    const data = pieces.findIndex(({ text }) => text.includes("$RC(") || text.includes("$RS("));
    expect(frame).toBeGreaterThanOrEqual(0);
    expect(data).toBeGreaterThan(frame);
    console.log(`the frame after ${pieces[frame].at} ms, the data after ${pieces[data].at} ms`);
  });

  test("two visitors don't share a sign-in limit, and a made-up address changes nothing", () => {
    const signIn = (extra: Record<string, string> = {}) => ({ url: `${API}/auth/login`, method: "POST", headers: { ...headers, ...extra }, body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password-1" }) });
    const left = (answers: { headers: Record<string, string> }[]) => answers.map((one) => Number(one.headers["ratelimit-remaining"]));
    const [first] = left(askFrom("worker-production", [signIn()]));
    const [other] = left(askFrom("web-production", [signIn()]));
    expect(left(askFrom("worker-production", [signIn({ "X-Forwarded-For": "203.0.113.9" }), signIn({ "X-Forwarded-For": "198.51.100.4, 203.0.113.10" }), signIn()]))).toEqual([first - 1, first - 2, first - 3]);
    expect(left(askFrom("web-production", [signIn()]))).toEqual([other - 1]);
  });

  test("the web server counts a visitor by their own address too", () => {
    // A public page's data is read by the web server for the visitor: the API
    // must count it against them, not against the web server.
    const count = { url: `${API}/markets` };
    const visit = { url: "http://proxy-production:3000/e/no-such-estate-abcde", headers: { "X-Forwarded-For": "203.0.113.9" } };
    const left = (service: string, visits: number) => {
      const answers = askFrom(service, [count, ...Array(visits).fill(visit), count]);
      return Number(answers[0].headers["ratelimit-remaining"]) - Number(answers.at(-1)!.headers["ratelimit-remaining"]);
    };
    expect(left("worker-production", 0)).toBe(1);
    expect(left("worker-production", 3)).toBeGreaterThanOrEqual(4);
    // Somebody else's visits aren't counted against this one.
    const [before] = askFrom("web-production", [count]);
    askFrom("worker-production", Array(3).fill(visit));
    const [after] = askFrom("web-production", [count]);
    expect(Number(before.headers["ratelimit-remaining"]) - Number(after.headers["ratelimit-remaining"])).toBe(1);
  });

  test("every header is what the server itself sends", () => {
    const CHANGES = ["date", "x-request-id", "ratelimit-remaining", "ratelimit-reset", "connection", "keep-alive", "transfer-encoding"];
    const same = (answers: { status: number; headers: Record<string, string> }[]) =>
      answers.map(({ status, headers: found }) => ({ status, ...Object.fromEntries(Object.entries(found).filter(([name]) => !CHANGES.includes(name)).map(([name, value]) => [name, value.replace(/nonce-[^']+/g, "nonce")])) }));
    for (const [port, server, urls] of [
      [3000, "web-production", ["/sign-in", "/buyers", "/e/no-such-estate-abcde", "/assets/fonts/Inter-latin.woff2", "/favicon.ico"]],
      [4000, "api-production", ["/api/v1/no-such-route", "/api/v1/markets", "/api/v1/buyers", "/l/none"]],
    ] as const) {
      const from = (host: string) => same(askFrom("worker-production", urls.map((url) => ({ url: `http://${host}:${port}${url}`, headers: { Host: "localhost" } }))));
      expect(from("proxy-production")).toEqual(from(server));
    }
  });

  test("a built file: brotli, or gzip, or as it is; the same bytes, kept for a year", async () => {
    const html = (await ask(`${WALKTHROUGH.appUrl}/sign-in`)).body.toString();
    const file = [...html.matchAll(/src="(\/_next\/static\/[^"]+\.js)"/g)][0][1];
    const url = `${WALKTHROUGH.appUrl}${file}`;
    const [plain, gzip, brotli] = await Promise.all([ask(url), ask(url, { headers: { "Accept-Encoding": "gzip" } }), ask(url, { headers: { "Accept-Encoding": "gzip, deflate, br, zstd" } })]);
    expect([plain, gzip, brotli].map((one) => one.headers["content-encoding"])).toEqual([undefined, "gzip", "br"]);
    expect(zlib.gunzipSync(gzip.body).equals(plain.body)).toBe(true);
    expect(zlib.brotliDecompressSync(brotli.body).equals(plain.body)).toBe(true);
    expect(brotli.body.length).toBeLessThan(gzip.body.length);
    for (const { headers: found } of [plain, gzip, brotli]) expect(found).toMatchObject({ "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff", vary: "Accept-Encoding" });
    const [direct] = askFrom("worker-production", [{ url: `http://web-production:3000${file}` }]);
    // Two names for the same type: text/javascript is today's, the other the older one.
    for (const type of [direct.headers["content-type"], plain.headers["content-type"]]) expect(type).toMatch(/^(text|application)\/javascript/);
    // A file that was never built, and a way out of the folder.
    expect((await ask(`${WALKTHROUGH.appUrl}/_next/static/chunks/none.js`)).status).toBe(404);
    expect((await ask(`${WALKTHROUGH.appUrl}/_next/static/..%2f..%2f..%2fetc/caddy/Caddyfile`)).status).not.toBe(200);
  });

  test("an upload over the limit is refused as before, one within it isn't", async ({ page }) => {
    expect((await page.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers, data: { email: SEEDED.owner, password: seedPassword() } })).status()).toBe(200);
    const send = (size: number) =>
      page.request.post(`${WALKTHROUGH.apiUrl}/api/v1/files/receipts?name=a.png`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "image/png", "Idempotency-Key": crypto.randomUUID() }, data: Buffer.alloc(size, 7) });
    // Not a picture: refused for that, once it has all arrived.
    expect([(await send(5 * 1024 * 1024)).status(), (await send(5 * 1024 * 1024 + 1)).status()]).toEqual([415, 413]);
  });
});
