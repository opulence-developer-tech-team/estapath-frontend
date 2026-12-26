import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { clearServerFaults, greeting, openMenu, SEEDED, setServerFaults, signIn, watchApiCalls, watchErrors } from "./helpers";

// Phase 6 slice 1 (15 §2, §3, §12): Today, a sales rep's home, and the
// Owner's view of anyone's list.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = async (request: APIRequestContext, method: "post" | "patch", route: string, data: unknown) => {
  const res = await request[method](api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const stamp = () => crypto.randomBytes(4).toString("hex");
const addBuyer = async (request: APIRequestContext, name: string, more: Record<string, unknown> = {}) => {
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await write(request, "post", "/buyers", { name, phone, source: "whatsapp", confirmSimilar: true, ...more });
  return buyer.id as string;
};
const DAY_MS = 86_400_000;
const visible = { visible: true };
const heading = (page: Page) => page.getByRole("heading", { level: 1 }).filter(visible);
const toDo = (page: Page) => page.getByRole("list", { name: "To do today" }).filter(visible);
const rowOf = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name }).filter(visible);
// The whole list, however many pages other tests' buyers have made it.
const showAll = async (page: Page) => {
  const more = page.getByRole("button", { name: "Show 20 more" }).filter(visible);
  while (await more.count()) {
    const before = await toDo(page).getByRole("listitem").count();
    await more.click();
    await expect.poll(() => toDo(page).getByRole("listitem").count()).toBeGreaterThan(before);
  }
};

test.afterEach(async ({ request }) => {
  await clearServerFaults(request);
});

test("a rep lands on Today, and each buyer says why they are there", async ({ page }) => {
  const errors = watchErrors(page);
  await signIn(page, SEEDED.rep);
  await expect(page).toHaveURL(/\/today$/);
  await expect(heading(page)).toHaveText(greeting());

  const [fresh, late, today, planned, idle] = ["Fresh", "Late", "Due", "Planned", "Idle"].map((word) => `QA ${word} ${stamp()}`);
  await addBuyer(page.request, fresh);
  await addBuyer(page.request, late, { nextAction: "Send the survey plan", nextActionAt: new Date(Date.now() - 3 * DAY_MS).toISOString() });
  await addBuyer(page.request, today, { nextAction: "Call about the deposit", nextActionAt: new Date().toISOString() });
  await addBuyer(page.request, planned, { nextAction: "Ring back", nextActionAt: new Date(Date.now() + 5 * DAY_MS).toISOString() });
  await addBuyer(page.request, idle, { stage: "contacted" });

  await page.reload();
  await expect(page.getByText(/^\w+,? \d+ \w+ · \d+ to do$/).filter(visible)).toBeVisible();
  await showAll(page);
  await expect(rowOf(page, fresh)).toContainText("New buyer, enquired today");
  await expect(rowOf(page, late)).toContainText("(3 days ago): Send the survey plan");
  await expect(rowOf(page, today)).toContainText("Follow-up due today: Call about the deposit");
  // Something planned for another day isn't today's work.
  await expect(rowOf(page, planned)).toHaveCount(0);
  // Nothing planned at all: below the list, not counted in it.
  await expect(toDo(page).filter({ hasText: idle })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "No next step" }).filter(visible)).toBeVisible();

  // Most urgent first: new buyers, then overdue, then due today.
  const order = (await toDo(page).getByRole("listitem").allInnerTexts()).map((text) => [fresh, late, today].findIndex((name) => text.includes(name))).filter((at) => at >= 0);
  expect(order).toEqual([0, 1, 2]);

  // A row opens the buyer.
  await rowOf(page, late).getByRole("link").click();
  await expect(heading(page)).toHaveText(late);
  expect(errors).toEqual([]);
});

test("a row goes when the record behind it changes, without a reload", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Clear ${stamp()}`;
  const id = await addBuyer(page.request, name, { nextAction: "Ring", nextActionAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  const comeBack = () => page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await comeBack();
  await expect(page.getByText(/· \d+ to do$/).filter(visible)).toBeVisible();
  await showAll(page);
  await expect(rowOf(page, name)).toHaveCount(1);
  await write(page.request, "patch", `/buyers/${id}/next-action`, { nextAction: "Ring", nextActionAt: new Date(Date.now() + 2 * DAY_MS).toISOString() });
  // Focus and visibility events within a second count as one (useWindowFocus).
  await page.waitForTimeout(1100);
  await comeBack();
  await expect(rowOf(page, name)).toHaveCount(0);
});

test("the app opens on Today for a rep, from / and the logo, and the dashboard is under More", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/);
  await page.getByLabel("Email").fill(SEEDED.rep);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(heading(page)).toHaveText(greeting());

  await openMenu(page, "Dashboard");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.getByRole("banner").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/today$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/today$/);
});

test("the Owner's home stays the dashboard; they open any rep's list and can link to it", async ({ page, browser }) => {
  const rep = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signIn(rep, SEEDED.rep);
  await expect(heading(rep)).toHaveText(greeting());
  const name = `QA Theirs ${stamp()}`;
  await addBuyer(rep.request, name, { nextAction: "Ring", nextActionAt: new Date(Date.now() - 40 * DAY_MS).toISOString() });
  const me = (await (await rep.request.get(api("/auth/me"))).json()).data.user;

  await signIn(page, SEEDED.owner);
  await expect(page).toHaveURL(/\/dashboard/);
  const unassigned = `QA Nobody ${stamp()}`;
  await addBuyer(page.request, unassigned, { assignedUserId: undefined });
  await openMenu(page, "Today's list");
  await expect(heading(page)).toHaveText("My list for today");
  await page.getByLabel("Whose list").filter(visible).selectOption(me.id);
  await expect(page).toHaveURL(new RegExp(`/today\\?rep=${me.id}$`));
  await expect(heading(page)).toHaveText(new RegExp(`^${me.firstName}.*'s list for today$`));
  await showAll(page);
  await expect(rowOf(page, name)).toHaveCount(1);
  await expect(rowOf(page, unassigned)).toHaveCount(0);

  await page.reload();
  await expect(heading(page)).toHaveText(new RegExp(`^${me.firstName}.*'s list for today$`));
  await page.getByLabel("Whose list").filter(visible).selectOption("");
  await expect(heading(page)).toHaveText("My list for today");
});

test("a rep never sees another rep's list, even by its address", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  await signIn(other, "rep2@example.com");
  await expect(heading(other)).toHaveText(greeting());
  const theirs = `QA Private ${stamp()}`;
  await addBuyer(other.request, theirs);
  const otherId = (await (await other.request.get(api("/auth/me"))).json()).data.user.id;

  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  await expect(page.getByLabel("Whose list")).toHaveCount(0);
  await page.goto(`/today?rep=${otherId}`);
  await expect(page.getByRole("alert").filter({ hasText: /./ }).filter(visible)).toBeVisible();
  await expect(page.getByText(theirs)).toHaveCount(0);
});

test("the list comes with the page; if the web server can't read it, the browser does", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const summary = page.getByText(/· (\d+ to do|nothing to do)$/).filter(visible);
  const calls = watchApiCalls(page);
  await page.goto("/today");
  await expect(summary).toBeVisible();
  expect(calls.filter((call) => call === "GET /daily-list")).toEqual([]);

  await setServerFaults(page.request, [{ path: "/daily-list", status: 503 }]);
  await page.goto("/today");
  await expect(summary).toBeVisible();
  expect(calls.filter((call) => call === "GET /daily-list")).toHaveLength(1);
});

test("a failed read says so and can be tried again", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  await setServerFaults(page.request, [{ path: "/daily-list", status: 503 }]);
  let failing = true;
  await page.route("**/api/v1/daily-list*", (route) => (failing ? route.abort() : route.continue()));
  await page.goto("/today");
  const again = page.getByRole("button", { name: "Try again" }).filter(visible);
  await expect(again).toBeVisible();
  failing = false;
  await again.click();
  await expect(page.getByText(/· (\d+ to do|nothing to do)$/).filter(visible)).toBeVisible();
});
