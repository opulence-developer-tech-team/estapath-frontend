import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";

export const SEEDED = {
  owner: "owner@example.com",
  rep: "rep1@example.com",
  platformAdmin: "admin@example.com",
  password: E2E.seedPassword,
};

export const uniqueEmail = (prefix: string) => `${prefix}.${Date.now()}${Math.floor(Math.random() * 1000)}@example.com`;

// For a file that answers through the real API (route.fetch): what is still
// being read when a test ends is dropped, not read from a closed page
// (tests/unit/browserTestRoutes.test.ts).
export const dropReadsAtEnd = (on: typeof test) => on.afterEach(({ page }) => page.unrouteAll({ behavior: "ignoreErrors" }));

// The latest code or link emailed to an address (test-support outbox).
export const latestEmail = async (request: APIRequestContext, email: string) => {
  const res = await request.get(`${E2E.apiUrl}/api/v1/test-support/outbox`, { params: { email } });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).data as { code: string | null; link: string | null };
};

export const signIn = async (page: Page, email: string, password = SEEDED.password) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

// The dashboard's greeting (P3-UI): "Good morning, Ada", or afternoon or
// evening by the organisation's clock. Without a name: anyone's.
export const greeting = (firstName?: string) =>
  new RegExp(`^Good (morning|afternoon|evening), ${firstName ? firstName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$" : ""}`);

// The app's menu (UI-M): the sidebar on desktop, the rail on tablets and the
// bottom bar on phones, where the pages that don't fit are under More.
const mainNav = (page: Page) => page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
const moreButton = (page: Page) => mainNav(page).getByRole("button", { name: "More", exact: true });
const moreSheet = (page: Page) => page.getByRole("dialog", { name: "More" });

// Opens a menu page, through More if it isn't in the bar. (The platform
// console has its own menu, with no More.)
export const openMenu = async (page: Page, label: string) => {
  const anyNav = page.getByRole("navigation").filter({ visible: true });
  await expect(anyNav.first()).toBeVisible();
  // Design C: until the session arrives the menu is a placeholder frame
  // (inside a disabled fieldset) without the role's pages, so a desktop menu
  // could look as if the page were only under More. Wait for the real one.
  await expect(page.locator("fieldset:disabled").filter({ has: page.getByRole("navigation") })).toHaveCount(0);
  const link = anyNav.getByRole("link", { name: label, exact: true });
  if (await link.count()) return link.first().click();
  await moreButton(page).click();
  await moreSheet(page).getByRole("link", { name: label, exact: true }).click();
  await expect(moreSheet(page)).toBeHidden();
};

// Every page the menu offers, in the bar (or sidebar) and under More.
export const menuLabels = async (page: Page) => {
  await expect(mainNav(page).first()).toBeVisible();
  const shown = await mainNav(page).getByRole("link").allInnerTexts();
  if (!(await moreButton(page).count())) return shown;
  await moreButton(page).click();
  const more = await moreSheet(page).getByRole("link").allInnerTexts();
  await moreSheet(page).getByRole("button", { name: "Close" }).click();
  await expect(moreSheet(page)).toBeHidden();
  return [...shown, ...more];
};

// A screen's main action (UI-M): the FAB on phones, the header button from
// 640 px. At the top of the page the FAB may be stepping aside over a form;
// at the end of the page it never is (the page leaves room for it).
export const openMainAction = async (page: Page, name: string) => {
  const action = page.getByRole("link", { name, exact: true }).filter({ visible: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  if (!(await action.count())) await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(action).toHaveCount(1);
  await action.click();
};

// Doc 10 §8.11: makes the web server's next reads of an API path fail
// (a status), wait (delayMs) or lose their connection (drop), through the
// in-memory API's test-support switch. Browser calls are never touched, so a
// test can still hold or fail those itself as before.
export interface ServerFault {
  path: string;
  status?: number;
  delayMs?: number;
  drop?: boolean;
  times?: number;
}

export const setServerFaults = async (request: APIRequestContext, faults: ServerFault[]) => {
  const res = await request.put(`${E2E.apiUrl}/api/v1/test-support/server-faults`, {
    headers: { Origin: E2E.appUrl },
    data: { faults: faults.map((fault) => ({ times: 1, ...fault })) },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
};

export const clearServerFaults = async (request: APIRequestContext) => {
  const res = await request.delete(`${E2E.apiUrl}/api/v1/test-support/server-faults`, { headers: { Origin: E2E.appUrl } });
  expect(res.ok()).toBeTruthy();
};

// API calls the browser makes, as "GET /dashboard" (no /api/v1, no query).
export const watchApiCalls = (page: Page) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(E2E.apiUrl)) return;
    calls.push(`${request.method()} ${new URL(request.url()).pathname.replace(/^\/api\/v1/, "")}`);
  });
  return calls;
};

// Console errors and uncaught errors on a page (hydration mismatches show
// as one or the other).
export const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};
