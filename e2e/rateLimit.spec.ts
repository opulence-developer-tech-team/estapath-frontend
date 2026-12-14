import crypto from "crypto";
import { APIRequestContext, expect, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { RunningServer, serverDataLines, startApi, startProxy, startWeb } from "./serverHarness";

// Doc 10 §8.11 A: the API limits requests per visitor address. Calls the
// web server makes (the public estate page, a signed-in screen's data) must
// count against the visitor, not against the web server, or one busy
// visitor would use up everyone's limit. The address passed on is the one
// the trusted proxy in front of the web server added (the rightmost
// X-Forwarded-For entry), so a browser can't choose its own.
//
// Its own API (limit 30 a minute), its own web server and two proxy ports,
// one per visitor.

const LIMIT = 30;
const API_PORT = 4101;
const WEB_PORT = 3101;
const API = `http://127.0.0.1:${API_PORT}`;
const VISITOR_A = { port: 3102, address: "203.0.113.10" };
const VISITOR_B = { port: 3103, address: "203.0.113.20" };
const via = (visitor: { port: number }, path: string) => `http://127.0.0.1:${visitor.port}${path}`;

let api: RunningServer;
let web: RunningServer;
let proxies: { stop: () => Promise<void> }[] = [];

test.describe.configure({ mode: "serial", timeout: 300_000 });

test.beforeAll(async () => {
  test.setTimeout(300_000);
  api = await startApi(API_PORT, { RATE_LIMIT_PER_MINUTE: String(LIMIT) });
  web = await startWeb(WEB_PORT, `http://localhost:${API_PORT}`);
  proxies = [await startProxy(VISITOR_A.port, WEB_PORT, VISITOR_A.address), await startProxy(VISITOR_B.port, WEB_PORT, VISITOR_B.address)];
});

test.afterAll(async () => {
  for (const proxy of proxies) await proxy.stop();
  await web?.stop();
  await api?.stop();
});

const write = (request: APIRequestContext, method: "post" | "patch", route: string, data?: unknown) =>
  request[method](`${API}/api/v1${route}`, { headers: { Origin: `http://localhost:${WEB_PORT}`, "Idempotency-Key": crypto.randomUUID() }, ...(data !== undefined && { data }) });

// The seeded owner, signed in through the API: the cookies are the
// visitor's, for 127.0.0.1 like the pages below.
const signInOwner = async (request: APIRequestContext) => {
  const res = await write(request, "post", "/auth/login", { email: "owner@example.com", password: E2E.seedPassword });
  expect(res.status(), await res.text()).toBe(200);
};

// A published estate page on this API (no photos).
const publishEstate = async (request: APIRequestContext) => {
  const estate = await write(request, "post", "/estates", { name: `QA Limit ${Date.now()}`, location: { area: "Lekki", city: "Lagos" } });
  const estateId = (await estate.json()).data.estate.id as string;
  const draftId = (await (await write(request, "post", "/property-info", { estateId })).json()).data.version.id as string;
  const content = {
    prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_500_000_000, note: "" }],
    titleDocuments: [{ type: "c_of_o", status: "obtained" }],
    inspection: { days: ["saturday"], times: "10am to 2pm", meetingPoint: "Estate gate", videoAvailable: false },
    included: ["Perimeter fence"],
    noExtraFees: true,
  };
  expect((await write(request, "patch", `/property-info/${draftId}`, { content })).ok()).toBeTruthy();
  expect((await write(request, "patch", `/property-info/${draftId}/approve`)).ok()).toBeTruthy();
  const published = await write(request, "patch", `/estates/${estateId}/page`, { published: true });
  return new URL((await published.json()).data.estate.page.url as string).pathname;
};

test("two visitors through the web server have separate limits, and a browser's own X-Forwarded-For can't pick an address", async ({ browser, playwright }) => {
  const setup = await playwright.request.newContext();
  await signInOwner(setup);
  const pagePath = await publishEstate(setup);
  await setup.dispose();

  const contextA = await browser.newContext();
  const contextB = await browser.newContext();
  await signInOwner(contextA.request);
  await signInOwner(contextB.request);
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  // Visitor A's server-side calls use up A's limit: one API call per estate
  // page load (the page and its preview tags share one read).
  let shownA = 0;
  for (let load = 0; load < LIMIT + 2; load++) {
    const html = await (await contextA.request.get(via(VISITOR_A, pagePath))).text();
    if (html.includes("Five minutes") || html.includes("Perimeter fence")) shownA++;
  }
  expect(shownA).toBeLessThanOrEqual(LIMIT);
  await pageA.goto(via(VISITOR_A, pagePath));
  await expect(pageA.getByRole("heading", { name: "Service temporarily unavailable, please try again" })).toBeVisible();

  // A's signed-in screen falls back too: its session read was refused.
  const from = web.lines.length;
  await pageA.goto(via(VISITOR_A, "/dashboard"));
  await expect.poll(() => serverDataLines(web, from).join("\n")).toContain("status: [429]");

  // Visitor B is untouched: the estate page and B's dashboard come from the
  // server.
  await pageB.goto(via(VISITOR_B, pagePath));
  await expect(pageB.getByText("Perimeter fence")).toBeVisible();
  const fromB = web.lines.length;
  await pageB.goto(via(VISITOR_B, "/dashboard"));
  await expect.poll(() => serverDataLines(web, fromB).join("\n")).toContain("server data used - screen: [dashboard]");

  // A browser that writes its own X-Forwarded-For (here: B's address, then
  // a list) still counts against its own address: the proxy's entry is the
  // last one, and only that one is passed on.
  for (const forged of [VISITOR_B.address, `${VISITOR_B.address}, 198.51.100.7`]) {
    const html = await (await contextA.request.get(via(VISITOR_A, pagePath), { headers: { "X-Forwarded-For": forged } })).text();
    expect(html).toContain("Service temporarily unavailable");
  }
  // ...and B's limit was not touched by it.
  await pageB.goto(via(VISITOR_B, pagePath));
  await expect(pageB.getByText("Perimeter fence")).toBeVisible();

  await contextA.close();
  await contextB.close();
});
