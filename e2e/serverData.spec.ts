import crypto from "crypto";
import fs from "fs";
import path from "path";
import { APIRequestContext, BrowserContext, expect, Locator, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { clearServerFaults, greeting, openMenu, SEEDED, setServerFaults, signIn, watchApiCalls, watchErrors } from "./helpers";
import { RunningServer, serverDataLines, startWeb } from "./serverHarness";
import { clickSignOut } from "./signOut";

// Doc 10 §8 design C, against the real API (in-memory database) and the
// production build: each screen's content comes from the web server with the
// HTML, and every case where it can't falls back to the browser as before.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const SCRIPTS = "**/_next/static/**/*.js";
const OWNER = "Adaeze";

const signedIn = async (page: Page, email = SEEDED.owner) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const write = (request: APIRequestContext, method: "post" | "patch" | "delete", route: string, data?: unknown) =>
  request[method](api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, ...(data !== undefined && { data }) });

const addBuyer = async (request: APIRequestContext, name: string) => {
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const res = await write(request, "post", "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  expect(res.status(), await res.text()).toBe(201);
};

const newThisMonth = (page: Page) =>
  page.getByRole("link").filter({ hasText: "New buyers this month" }).filter({ visible: true }).locator("span.tabular-nums");

test.afterEach(async ({ request }) => {
  await clearServerFaults(request);
});

test.describe("the dashboard", () => {
  test("its content is in the server's HTML, before the scripts run, with the buttons that need them disabled", async ({ page }) => {
    await signedIn(page);
    await page.route(SCRIPTS, (route) => route.abort());
    const calls = watchApiCalls(page);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: greeting(OWNER) })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Key numbers" })).toBeAttached();
    await expect(page.getByText("New buyers this month").filter({ visible: true })).toBeVisible();
    await expect(page.getByTestId("skeleton")).toHaveCount(0);
    // The menu's links work as links; More and Sign out wait for the scripts.
    await expect(page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More" })).toBeDisabled();
    await expect(page.getByRole("link", { name: "Buyers" }).filter({ visible: true }).first()).toBeEnabled();
    expect(calls).toEqual([]);
  });

  test("a first load reads on the web server only: the browser asks for neither the session nor the summary", async ({ page }) => {
    await signedIn(page);
    const errors = watchErrors(page);
    const calls = watchApiCalls(page);
    await page.goto("/dashboard");
    await expect(newThisMonth(page)).toBeVisible();
    await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" })).toBeVisible();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1_000);
    expect(calls.filter((call) => call === "GET /auth/me" || call === "GET /dashboard")).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("an in-app tap reads on the web server, not in the browser too", async ({ page }) => {
    await signedIn(page);
    await openMenu(page, "Buyers");
    await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();
    const calls = watchApiCalls(page);
    await openMenu(page, "Home");
    await expect(newThisMonth(page)).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(calls.filter((call) => call === "GET /dashboard")).toEqual([]);
  });

  test("B: coming back (menu, link, Back) reads again and shows the new figure, never the old one", async ({ page }) => {
    await signedIn(page);
    const before = Number(await newThisMonth(page).textContent());

    // Through the menu.
    await openMenu(page, "Buyers");
    await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();
    await addBuyer(page.request, `QA Back ${Date.now()}`);
    await openMenu(page, "Home");
    await expect(newThisMonth(page)).toHaveText(String(before + 1));

    // Through a link (the logo goes home).
    await openMenu(page, "Collections");
    await expect(page.getByRole("heading", { level: 1, name: "Collections" })).toBeVisible();
    await addBuyer(page.request, `QA Back ${Date.now()}`);
    await page.getByRole("banner").getByRole("link").first().click();
    await expect(newThisMonth(page)).toHaveText(String(before + 2));

    // Through Back.
    await openMenu(page, "Buyers");
    await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();
    await addBuyer(page.request, `QA Back ${Date.now()}`);
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard$/);
    // The old figure is never shown as current: only the skeleton, then the new one.
    // The old figure is never shown as current: while the read is out, the
    // card shows nothing or the skeleton, never ${before + 2}.
    const seen: string[] = [];
    for (let i = 0; i < 20; i++) {
      const shown = await newThisMonth(page).textContent({ timeout: 50 }).catch(() => null);
      if (shown) seen.push(shown);
      if (shown === String(before + 3)) break;
      await page.waitForTimeout(50);
    }
    expect(seen).not.toContain(String(before + 2));
    await expect(newThisMonth(page)).toHaveText(String(before + 3));
  });

  test("D: after sign-out, Back shows nothing of the old user; another company, then a rep, see only their own", async ({ page }) => {
    await signedIn(page);
    await expect(page.getByTestId("account-summary")).toContainText(SEEDED_ORG);
    await clickSignOut(page);
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goBack();
    await page.waitForTimeout(1_500);
    await expect(page.getByText(OWNER)).toHaveCount(0);
    await expect(page.getByText(SEEDED_ORG)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Key numbers" })).toHaveCount(0);

    await signIn(page, "owner2@example.com");
    await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
    await expect(page.getByTestId("account-summary")).toContainText("Second Homes Ltd");
    await expect(page.getByText(SEEDED_ORG)).toHaveCount(0);
    await expect(page.getByText(OWNER)).toHaveCount(0);
    await clickSignOut(page);
    await expect(page).toHaveURL(/\/sign-in/);

    await signIn(page, SEEDED.rep);
    await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
    await expect(page.getByTestId("account-summary")).toContainText("Sales rep");
    await expect(page.getByText("Second Homes Ltd")).toHaveCount(0);
    await expect(page.getByText("Ibrahim")).toHaveCount(0);
  });
});

const SEEDED_ORG = "Demo Estates Ltd";

test.describe("the dashboard falls back to the browser", () => {
  const cases: { name: string; fault: { path: string; status?: number; delayMs?: number; drop?: boolean } }[] = [
    { name: "a 403", fault: { path: "/dashboard", status: 403 } },
    { name: "a 404", fault: { path: "/dashboard", status: 404 } },
    { name: "a 500", fault: { path: "/dashboard", status: 500 } },
    { name: "a 503", fault: { path: "/dashboard", status: 503 } },
    { name: "a 401 (revoked or expired at the API)", fault: { path: "/dashboard", status: 401 } },
    { name: "an API slower than 3 s", fault: { path: "/dashboard", delayMs: 4_000 } },
    { name: "a dropped connection", fault: { path: "/dashboard", drop: true } },
  ];
  for (const { name, fault } of cases) {
    test(`on ${name}: the browser reads the summary itself`, async ({ page, request }) => {
      await signedIn(page);
      await setServerFaults(request, [fault]);
      const calls = watchApiCalls(page);
      const started = Date.now();
      await page.goto("/dashboard");
      await expect(newThisMonth(page)).toBeVisible();
      // The browser made the read the server couldn't; the session still came from the server.
      expect(calls.filter((call) => call === "GET /dashboard")).toHaveLength(1);
      expect(calls.filter((call) => call === "GET /auth/me")).toHaveLength(0);
      if (fault.delayMs) expect(Date.now() - started).toBeLessThan(fault.delayMs + 2_000);
    });
  }

  test("when the session read fails, the frame reads the session in the browser too", async ({ page, request }) => {
    await signedIn(page);
    await setServerFaults(request, [{ path: "/auth/me", status: 503 }]);
    const calls = watchApiCalls(page);
    await page.goto("/dashboard");
    await expect(newThisMonth(page)).toBeVisible();
    expect(calls.filter((call) => call === "GET /auth/me")).toHaveLength(1);
  });

  test("an expired access cookie: the browser refreshes once, and the session stays live", async ({ page, context }) => {
    await signedIn(page);
    await context.clearCookies({ name: "estapath_at" });
    const calls = watchApiCalls(page);
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: greeting(OWNER) })).toBeVisible();
    await expect(newThisMonth(page)).toBeVisible();
    expect(calls.filter((call) => call === "POST /auth/refresh")).toHaveLength(1);
    // Not revoked: the next load reads on the server again.
    calls.length = 0;
    await page.reload();
    await expect(newThisMonth(page)).toBeVisible();
    await page.waitForTimeout(500);
    expect(calls.filter((call) => ["GET /auth/me", "GET /dashboard", "POST /auth/refresh"].includes(call))).toEqual([]);
  });

  test("a revoked session (signed out everywhere elsewhere) ends at sign-in, as before", async ({ page, browser }) => {
    await signedIn(page);
    const other: BrowserContext = await browser.newContext();
    const otherPage = await other.newPage();
    await signIn(otherPage, SEEDED.owner);
    await expect(otherPage.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
    expect((await write(other.request, "post", "/auth/logout-everywhere")).ok()).toBeTruthy();
    await other.close();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in/, { timeout: 15_000 });
    await expect(page.getByText(OWNER)).toHaveCount(0);
  });
});

test.describe("with the API down for the web server", () => {
  let web: RunningServer;
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    // A web server whose API address answers nothing (port 9: discard).
    web = await startWeb(3105, "http://127.0.0.1:9");
  });
  test.afterAll(async () => web?.stop());

  test("the dashboard still shows, read in the browser", async ({ page, context }) => {
    await signedIn(page);
    const cookies = await context.cookies();
    expect(cookies.some((cookie) => cookie.name === "estapath_at")).toBeTruthy();
    const from = web.lines.length;
    const calls = watchApiCalls(page);
    await page.goto("http://localhost:3105/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: greeting(OWNER) })).toBeVisible();
    await expect(newThisMonth(page)).toBeVisible();
    expect(calls.filter((call) => call === "GET /dashboard")).toHaveLength(1);
    const lines = serverDataLines(web, from).join("\n");
    expect(lines).toContain("fallback - reason: [network] - screen: [dashboard]");
    // Nothing secret in the web server's log.
    const all = web.lines.join("\n");
    for (const cookie of cookies) if (cookie.value.length > 8) expect(all).not.toContain(cookie.value);
    for (const personal of [SEEDED.owner, OWNER, "Okafor", "Bearer", "estapath_at="]) expect(all).not.toContain(personal);
  });
});

// Found on 2 January 2027: the web server's log had "encountered the unstable
// value Date.now() while prerendering" on almost every visit to sign in.
test("signing in, up and with Google are drawn with no error in the web server's log", async ({ request }) => {
  test.setTimeout(180_000);
  const web = await startWeb(3106, E2E.apiUrl);
  try {
    for (const path of ["/sign-in", "/sign-up", "/google", "/sign-in", "/sign-up", "/google"]) expect((await request.get(`http://localhost:3106${path}`)).status(), path).toBe(200);
    expect(web.lines.filter((line) => /error/i.test(line))).toEqual([]);
  } finally {
    await web.stop();
  }
});

// ── The other five screens (slices 2–6), one entry each ───────────────────

interface QaSale {
  buyerId: string;
  buyerName: string;
  saleId: string;
}

// A QA buyer with a sale on the first available plot (₦2,500,000 deposit
// due today), through the API.
const qaSale = async (request: APIRequestContext): Promise<QaSale> => {
  // The first available plot, from the last estate listed first: other
  // specs sell Palm Grove's plots and need some left.
  const estates = (await (await request.get(api("/estates"))).json()).data.estates as { id: string; name: string }[];
  let unit: { id: string; status: string } | undefined;
  for (const estate of [...estates].reverse()) {
    const units = (await (await request.get(api(`/units?estateId=${estate.id}`))).json()).data.units as { id: string; status: string }[];
    unit = units.find((row) => row.status === "available");
    if (unit) break;
  }
  expect(unit, "an available plot for the QA sale").toBeTruthy();
  const buyerName = `QA Server ${Date.now().toString(36)}`;
  const buyer = await write(request, "post", "/buyers", { name: buyerName, phone: `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`, source: "referral", confirmSimilar: true });
  expect(buyer.status(), await buyer.text()).toBe(201);
  const buyerId = (await buyer.json()).data.buyer.id as string;
  const today = new Date().toISOString().slice(0, 10);
  const next = new Date();
  next.setUTCMonth(next.getUTCMonth() + 1);
  const sale = await write(request, "post", "/sales", {
    buyerId,
    unitId: unit!.id,
    saleDate: today,
    firstDueDate: next.toISOString().slice(0, 10),
    terms: { depositType: "fixed", depositMinor: 250_000_000, instalmentCount: 3, instalmentAmountRule: "equal_split" },
  });
  expect(sale.status(), await sale.text()).toBe(201);
  return { buyerId, buyerName, saleId: (await sale.json()).data.sale.id as string };
};

// Records a QA payment (a new amount each time: the same one again is a
// possible duplicate) and gives the amount as the app shows it.
const recordPayment = async (request: APIRequestContext, saleId: string) => {
  const amountMinor = 1_000_000 + Math.floor(Math.random() * 100_000) * 100;
  const res = await write(request, "post", "/payments", { amountMinor, paidAt: new Date().toISOString().slice(0, 10), method: "bank_transfer", saleId });
  expect(res.status(), await res.text()).toBe(201);
  return `₦${(amountMinor / 100).toLocaleString("en-NG")}`;
};

// A buyer's page, opened as a user would: Buyers, search, the row.
const openBuyer = async (page: Page, sale: QaSale) => {
  await openMenu(page, "Buyers");
  await page.getByLabel("Search by name or phone number").filter({ visible: true }).fill(sale.buyerName);
  await page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).getByRole("link", { name: new RegExp(sale.buyerName) }).click();
  await expect(page.getByRole("heading", { level: 1, name: sale.buyerName }).filter({ visible: true })).toBeVisible();
};

interface ServerScreen {
  name: string;
  // Whether its tests need a QA buyer with a sale.
  needsSale: boolean;
  // The screen's address (some need a QA sale).
  path: (sale: QaSale) => string;
  // The API reads the web server makes for it ("GET /collections").
  reads: (sale: QaSale) => string[];
  // Something only its data shows, and the part that changes in B.
  content: (page: Page, sale: QaSale) => Locator;
  // Where a user goes first to reach it, if not straight from the menu.
  approach?: (page: Page, sale: QaSale) => Promise<void>;
  // The tap that opens it (a menu page, or a link on the approach's screen).
  open: (page: Page, sale: QaSale) => Promise<void>;
  // A change that shows on it (B), and the text that then must show, if any
  // (else what it shows must differ).
  change: (request: APIRequestContext, sale: QaSale) => Promise<string | void>;
}

const SCREENS: ServerScreen[] = [
  {
    name: "Collections",
    needsSale: true,
    path: () => "/collections",
    reads: () => ["GET /collections"],
    content: (page) => page.getByRole("region", { name: "Collections figures" }).filter({ visible: true }),
    open: (page) => openMenu(page, "Collections"),
    // A payment waiting to be verified shows in "Collected this month".
    change: async (request, sale) => {
      await recordPayment(request, sale.saleId);
    },
  },
  {
    name: "Buyers list",
    needsSale: false,
    path: () => "/buyers",
    reads: () => ["GET /buyers"],
    content: (page) => page.getByRole("list", { name: "Buyers" }).filter({ visible: true }),
    open: (page) => openMenu(page, "Buyers"),
    // A new buyer is first in the list (recently changed first).
    change: async (request) => {
      const name = `QA List ${Date.now().toString(36)}`;
      await addBuyer(request, name);
      return name;
    },
  },
  {
    name: "Payments",
    needsSale: true,
    path: () => "/payments",
    reads: () => ["GET /payments", "GET /organizations/current/market"],
    content: (page) => page.getByRole("list", { name: "To verify" }).filter({ visible: true }),
    open: (page) => openMenu(page, "Payments"),
    // A new payment waits in the queue.
    change: (request, sale) => recordPayment(request, sale.saleId),
  },
  {
    name: "A sale",
    needsSale: true,
    path: (sale) => `/sales/${sale.saleId}`,
    reads: (sale) => [`GET /sales/${sale.saleId}`, `GET /sales/${sale.saleId}/payments`, "GET /organizations/current/market"],
    content: (page) => page.getByRole("region", { name: "Payments" }).filter({ visible: true }),
    approach: openBuyer,
    open: (page, sale) => page.locator(`a[href="/sales/${sale.saleId}"]`).filter({ visible: true }).first().click(),
    // A new payment is listed on the sale.
    change: (request, sale) => recordPayment(request, sale.saleId),
  },
  {
    name: "A buyer",
    needsSale: true,
    path: (sale) => `/buyers/${sale.buyerId}`,
    // The owner's view: the team list is read too (Owner/Admins only). The
    // QA buyer has no estates of interest and no campaign, so no second step.
    reads: (sale) => [`GET /buyers/${sale.buyerId}`, "GET /sales", "GET /inspections", `GET /buyers/${sale.buyerId}/timeline`, "GET /organizations/current/market", "GET /users"],
    content: (page) => page.getByRole("region", { name: "Timeline" }).filter({ visible: true }),
    // Buyers, searched, as a user would; the row is the tap.
    approach: async (page, sale) => {
      await openMenu(page, "Buyers");
      await page.getByLabel("Search by name or phone number").filter({ visible: true }).fill(sale.buyerName);
      await expect(page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).getByRole("link", { name: new RegExp(sale.buyerName) })).toBeVisible();
    },
    open: (page, sale) => page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).getByRole("link", { name: new RegExp(sale.buyerName) }).click(),
    // A new note is first on the timeline.
    change: async (request, sale) => {
      const body = `QA note ${Date.now().toString(36)}`;
      const res = await write(request, "post", `/buyers/${sale.buyerId}/notes`, { body });
      expect(res.status(), await res.text()).toBe(201);
      return body;
    },
  },
];

for (const screen of SCREENS) {
  test.describe(`${screen.name} (server first)`, () => {
    let sale: QaSale = { buyerId: "", buyerName: "", saleId: "" };
    // One QA sale for all of this screen's tests (plots are limited).
    test.beforeAll(async ({ playwright }) => {
      if (!screen.needsSale) return;
      const request = await playwright.request.newContext();
      const login = await request.post(api("/auth/login"), { headers: { Origin: E2E.appUrl }, data: { email: SEEDED.owner, password: SEEDED.password } });
      expect(login.status(), "sign in").toBe(200);
      sale = await qaSale(request);
      await request.dispose();
    });
    test.beforeEach(async ({ page }) => {
      await signedIn(page);
    });
    const reads = (calls: string[]) => calls.filter((call) => screen.reads(sale).includes(call));

    test("its content is in the server's HTML, before the scripts run", async ({ page }) => {
      await page.route(SCRIPTS, (route) => route.abort());
      const calls = watchApiCalls(page);
      await page.goto(screen.path(sale));
      await expect(screen.content(page, sale)).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More" })).toBeDisabled();
      expect(calls).toEqual([]);
    });

    test("a first load reads on the web server only, with no console errors", async ({ page }) => {
      const errors = watchErrors(page);
      const calls = watchApiCalls(page);
      await page.goto(screen.path(sale));
      await expect(screen.content(page, sale)).toBeVisible();
      await page.waitForTimeout(1_000);
      expect(reads(calls)).toEqual([]);
      expect(calls.filter((call) => call === "GET /auth/me")).toEqual([]);
      expect(errors).toEqual([]);
    });

    test("an in-app tap reads once, on the web server", async ({ page }) => {
      await openMenu(page, "Estates");
      await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
      await screen.approach?.(page, sale);
      await page.waitForTimeout(1_000);
      const calls = watchApiCalls(page);
      await screen.open(page, sale);
      await expect(screen.content(page, sale)).toBeVisible();
      await page.waitForTimeout(1_000);
      expect(reads(calls)).toEqual([]);
    });

    test("B: coming back by the menu and by Back reads again and shows the change", async ({ page }) => {
      await page.goto(screen.path(sale));
      const before = (await screen.content(page, sale).textContent())!;
      await openMenu(page, "Estates");
      await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
      const shows = async (marker: string | void, previous: string) => {
        if (marker) await expect(screen.content(page, sale)).toContainText(marker);
        else await expect(screen.content(page, sale)).not.toHaveText(previous);
        // A receipt still loading ("Loading the receipt…") is not a figure;
        // compare once it has (24 December: the reload's copy had loaded).
        await expect(screen.content(page, sale)).not.toContainText(/Loading/);
        return (await screen.content(page, sale).textContent())!;
      };
      const first = await screen.change(page.request, sale);
      await screen.approach?.(page, sale);
      await screen.open(page, sale);
      const afterMenu = await shows(first, before);

      await openMenu(page, "Estates");
      await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
      const second = await screen.change(page.request, sale);
      // Back to it (through the approach's screens, if any).
      await page.goBack();
      if (screen.approach) await expect(page).toHaveURL(new RegExp(`${screen.path(sale)}$`));
      const afterBack = await shows(second, afterMenu);
      // What it shows is what a fresh load shows: never an old figure as current.
      await page.reload();
      await expect(screen.content(page, sale)).toHaveText(afterBack);
    });

    // Each of its reads failing on its own: the whole screen falls back,
    // and the browser reads all of it, as before (§8.6).
    for (const [index] of screen.reads({ buyerId: ":id", buyerName: "", saleId: ":id" }).entries()) {
      test(`when the server's read ${index + 1} fails, the browser reads the whole screen itself`, async ({ page, request }) => {
        await setServerFaults(request, [{ path: screen.reads(sale)[index].slice(4), status: 500 }]);
        const calls = watchApiCalls(page);
        await page.goto(screen.path(sale));
        await expect(screen.content(page, sale)).toBeVisible();
        await page.waitForTimeout(500);
        expect(reads(calls).sort()).toEqual([...screen.reads(sale)].sort());
      });
    }
  });
}

test("the buyers list by first enquiry is read on the server with its filter", async ({ page }) => {
  await signedIn(page);
  const calls = watchApiCalls(page);
  // Phase 7: the dashboard's card opens its own list now; an address someone
  // kept still works.
  await page.goto("/buyers?enquiredFrom=2026-01-01T00%3A00%3A00.000Z");
  await expect(page.getByRole("button", { name: "Show buyers from any date" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("list", { name: "Buyers" }).filter({ visible: true })).toBeVisible();
  await page.waitForTimeout(1_000);
  expect(calls.filter((call) => call === "GET /buyers")).toEqual([]);
  // Removing the filter is the browser's read, as before.
  await page.getByRole("button", { name: "Show buyers from any date" }).filter({ visible: true }).click();
  await expect.poll(() => calls.filter((call) => call === "GET /buyers").length).toBe(1);
});

test("another company's sale or buyer, and a rep's view of someone else's, get the same not-found as before", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signedIn(page);
  const sale = await qaSale(page.request);
  for (const [email, label] of [["owner2@example.com", "another company"], [SEEDED.rep, "a rep it isn't assigned to"]]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const other = await context.newPage();
    await signIn(other, email);
    await expect(other.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
    const errors: string[] = [];
    other.on("pageerror", (error) => errors.push(error.message));
    await other.goto(`/sales/${sale.saleId}`);
    await expect(other.getByRole("alert").filter({ hasText: "Sale not found." }), label).toBeVisible();
    await expect(other.getByText(sale.buyerName)).toHaveCount(0);
    await other.goto(`/buyers/${sale.buyerId}`);
    await expect(other.getByRole("alert").filter({ hasText: "Buyer not found." }), label).toBeVisible();
    await expect(other.getByText(sale.buyerName)).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  }
});

// 24 December (walkthrough step 6.13): right after sign-in, while the
// web server was still reading the session, the frame on screen was the
// placeholder; More opened its sheet there, and the real frame replaced it
// a moment later, sheet and all. The placeholder's buttons now wait.
test("a menu opened while the signed-in frame is still arriving stays open", async ({ page, request }) => {
  await setServerFaults(request, [{ path: "/auth/me", delayMs: 2_000 }]);
  await signIn(page, SEEDED.owner);
  const more = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More", exact: true });
  await more.click();
  const sheet = page.getByRole("dialog", { name: "More" });
  await expect(sheet).toBeVisible();
  // Long enough for the session read to land and the real frame to arrive.
  await page.waitForTimeout(2_500);
  await expect(sheet).toBeVisible();
  await sheet.getByRole("link", { name: "Support access", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Support access" })).toBeVisible();
});

// Walkthrough step 55.5 (24 December, desktop): right after a page load the
// menu can still be the placeholder frame, without the role's pages; the
// menu helper took a missing sidebar link to mean "under More", which a
// desktop doesn't have. The helper waits for the real frame.
test("the menu helper waits for the real frame after a page load", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await setServerFaults(request, [{ path: "/auth/me", delayMs: 2_000 }]);
  // The walkthrough's page had loaded, but React still held the real frame
  // hidden; not waiting for the load reaches the same moment every time.
  await page.goto("/estates", { waitUntil: "commit" });
  await openMenu(page, "AI usage");
  await expect(page.getByRole("heading", { level: 1, name: "AI usage" })).toBeVisible();
});

// 24 December: when one of a screen's reads failed (a rep without payments
// opening Payments: 403) while the other was still out, stopping the other
// read left about 1 in 50 responses open after the last byte: the page was
// drawn but never finished loading. 150 loads catch it about 95% of the time.
test("a screen whose read fails part-way still finishes every response", async ({ page, context }) => {
  test.setTimeout(240_000);
  await signIn(page, "rep2@example.com");
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  let sent: Record<string, string> = {};
  page.on("request", async (request) => {
    if (request.resourceType() === "document") sent = await request.allHeaders();
  });
  await page.goto("/payments");
  await expect(page.getByText("Your role doesn't include payments.").filter({ visible: true })).toBeVisible();
  // The browser's own request, replayed: same headers and cookies.
  const headers = Object.fromEntries(Object.entries(sent).filter(([name]) => !name.startsWith(":")));
  headers.cookie = (await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
  const unfinished: number[] = [];
  for (let i = 0; i < 150; i++) {
    const res = await fetch(`${E2E.appUrl}/payments`, { headers });
    const ended = await Promise.race([res.arrayBuffer().then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5_000))]);
    if (!ended) unfinished.push(i);
  }
  expect(unfinished).toEqual([]);
});

test("a built page holds no seeded names or amounts", async () => {
  // Every person, estate, email, payment reference and money amount the
  // seeds write, read from the backend's seed files.
  const seedDir = path.resolve(__dirname, "../../estapath-backend/src/scripts");
  const seeded = new Set<string>();
  for (const file of fs.readdirSync(seedDir).filter((name) => /^seed.*\.ts$/.test(name))) {
    const text = fs.readFileSync(path.join(seedDir, file), "utf8");
    // Multi-word names ("Sola Martins", "Palm Grove Estate"), not plan names like "12 months".
    for (const match of text.matchAll(/[Nn]ame: "([A-Z][a-z]+(?: [A-Z][A-Za-z]+)+)"/g)) seeded.add(match[1]);
    for (const match of text.matchAll(/firstName: "([^"]+)", lastName: "([^"]+)"/g)) seeded.add(`${match[1]} ${match[2]}`);
    for (const match of text.matchAll(/"([a-z0-9.]+@example\.com)"/g)) seeded.add(match[1]);
    for (const match of text.matchAll(/"(SEED-[A-Z0-9-]+)"/g)) seeded.add(match[1]);
    // Amounts as a page would show them: 4_500_000 → "4,500,000".
    for (const match of text.matchAll(/amount[A-Za-z]*: ([0-9_]{5,})/g)) seeded.add(Number(match[1].replace(/_/g, "")).toLocaleString("en-NG"));
  }
  expect(seeded.size).toBeGreaterThan(30);
  const built = path.resolve(__dirname, "../.next/server/app");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      // The pages Next built ahead (HTML and the RSC payloads), not traces of source files.
      else if (/\.(html|rsc|body|meta)$/.test(entry.name)) files.push(full);
    }
  };
  walk(built);
  expect(files.length).toBeGreaterThan(10);
  const found: string[] = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    for (const value of seeded) if (text.includes(value)) found.push(`${path.relative(built, file)}: ${value}`);
  }
  expect(found).toEqual([]);
});
