import crypto from "crypto";
import fs from "fs";
import path from "path";
import { APIRequestContext, BrowserContext, expect, Page, test } from "@playwright/test";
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
