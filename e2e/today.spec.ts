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
// A row's own button; the first row is open already.
const openRow = async (page: Page, name: string) => {
  const button = rowOf(page, name).getByRole("button", { expanded: false }).first();
  if (await button.count()) await button.click();
  await expect(rowOf(page, name).getByLabel("What to know")).toBeVisible();
};
const sheet = (page: Page) => page.getByRole("dialog").filter(visible);
const overdue = (days = 2, nextAction = "Ring") => ({ nextAction, nextActionAt: new Date(Date.now() - days * DAY_MS).toISOString() });
const buyerNow = async (page: Page, id: string) => (await (await page.request.get(api(`/buyers/${id}`))).json()).data.buyer;
const openToday = async (page: Page) => {
  await page.goto("/today");
  await expect(page.getByText(/· (\d+ to do|nothing to do)$/).filter(visible)).toBeVisible();
  await showAll(page);
};
// A telephone link would leave the page: the browser only notes it.
const holdCalls = (page: Page) =>
  page.addInitScript(() => {
    document.addEventListener("click", (event) => {
      const link = (event.target as HTMLElement).closest?.("a[href^='tel:']");
      if (link) event.preventDefault();
    });
  });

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

  // A row opens in its place, and leads to the buyer's page.
  await openRow(page, late);
  await rowOf(page, late).getByRole("link", { name: "Open buyer's page" }).click();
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
  // The fresh list may be the one that grows past 20 rows, so "Show 20 more"
  // is looked for again until the row is there.
  await expect(async () => {
    await showAll(page);
    expect(await rowOf(page, name).count()).toBe(1);
  }).toPass({ timeout: 5000 });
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

// Slice 2 (15 §4, §12.1): clearing a row without a message.

test("the first row is open by itself, and only one row at a time", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const [one, two] = [`QA One ${stamp()}`, `QA Two ${stamp()}`];
  await addBuyer(page.request, one, overdue());
  await addBuyer(page.request, two, overdue());
  await openToday(page);
  await expect(toDo(page).getByRole("listitem").first().getByRole("button", { expanded: true })).toHaveCount(1);
  await openRow(page, one);
  await openRow(page, two);
  await expect(toDo(page).locator("button[aria-expanded=true]")).toHaveCount(1);
});

test("Later: a day is two taps, the words are kept, and the next row opens", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const [first, second] = [`QA Off ${stamp()}`, `QA After ${stamp()}`];
  const id = await addBuyer(page.request, first, overdue(60, "Send the survey plan"));
  await addBuyer(page.request, second, overdue(59));
  await openToday(page);
  await openRow(page, first);
  await rowOf(page, first).getByRole("button", { name: "Later" }).click();
  await expect(sheet(page).getByLabel("What to do")).toHaveValue("Send the survey plan");
  await sheet(page).getByRole("button", { name: /^Next week/ }).click();
  await expect(rowOf(page, first)).toHaveCount(0);
  await expect(rowOf(page, second).getByRole("button", { expanded: true })).toBeFocused();
  const buyer = await buyerNow(page, id);
  expect(buyer.nextAction).toBe("Send the survey plan");
  expect(new Date(buyer.nextActionAt).getTime()).toBeGreaterThan(Date.now() + 5 * DAY_MS);
});

test("Set next step takes a buyer out of No next step", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Idle ${stamp()}`;
  // Enquired long ago, so among the ten longest waiting.
  const id = await addBuyer(page.request, name, { stage: "contacted", enquiredAt: "2020-01-01T09:00:00Z" });
  await openToday(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("button", { name: "Set next step" }).click();
  await sheet(page).getByLabel("What to do").fill("Ask if they spoke to their spouse");
  // The first day offered: tomorrow, or Monday when that is a Sunday.
  await sheet(page).getByRole("button", { name: / \d+ \w{3}$/ }).first().click();
  await expect(rowOf(page, name)).toHaveCount(0);
  expect((await buyerNow(page, id)).nextAction).toBe("Ask if they spoke to their spouse");
});

test("a call: no answer leaves the row and says so; an answer clears it and sets the next follow-up", async ({ page }) => {
  await holdCalls(page);
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Call ${stamp()}`;
  const id = await addBuyer(page.request, name, overdue());
  await openToday(page);
  await openRow(page, name);
  const call = rowOf(page, name).getByRole("link", { name: "Call" });
  await expect(call).toHaveAttribute("href", `tel:${(await buyerNow(page, id)).phoneE164}`);
  await call.click();
  await sheet(page).getByRole("button", { name: "No answer" }).click();
  await expect(rowOf(page, name)).toContainText(/Called at .+, no answer/);
  expect((await buyerNow(page, id)).nextAction).toBe("Ring");

  await call.click();
  // Already chosen: in 3 days, "Follow up again".
  await expect(sheet(page).getByLabel("What to do")).toHaveValue("Follow up again");
  await sheet(page).getByRole("button", { name: "Yes, we spoke" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  const buyer = await buyerNow(page, id);
  expect(buyer.nextAction).toBe("Follow up again");
  expect(buyer.lastContactAt).toBeTruthy();
});

test("a long list keeps its place when it is read again", async ({ page }) => {
  await holdCalls(page);
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  for (let n = 0; n < 21; n++) await addBuyer(page.request, `QA Many ${stamp()}`);
  const name = `QA Last ${stamp()}`;
  // Due today comes after the new buyers: on the second page.
  await addBuyer(page.request, name, { nextAction: "Ring", nextActionAt: new Date().toISOString() });
  await openToday(page);
  const shown = await toDo(page).getByRole("listitem").count();
  expect(shown).toBeGreaterThan(20);
  await openRow(page, name);
  await rowOf(page, name).getByRole("link", { name: "Call" }).click();
  await sheet(page).getByRole("button", { name: "No answer" }).click();
  await expect(rowOf(page, name)).toContainText(/Called at .+, no answer/);
  expect(await toDo(page).getByRole("listitem").count()).toBe(shown);
});

test("a no-show is two taps: the row goes and tomorrow's follow-up is set", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Absent ${stamp()}`;
  const id = await addBuyer(page.request, name);
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estates[0].id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  await openToday(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByRole("button", { name: "No-show" }).click();
  // Slice 3: the message about it is offered in the row's place (3.3).
  await rowOf(page, name).getByRole("button", { name: "Not now" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  expect((await buyerNow(page, id)).nextAction).toBe("Agree a new inspection day");
});

test("a completed inspection is recorded from the list", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Came ${stamp()}`;
  const id = await addBuyer(page.request, name);
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estates[0].id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  await openToday(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByRole("button", { name: "They came" }).click();
  await sheet(page).getByLabel("Interest", { exact: true }).selectOption({ index: 1 });
  await sheet(page).getByRole("button", { name: /^Save/ }).click();
  await rowOf(page, name).getByRole("button", { name: "Not now" }).click();
  await expect(toDo(page).filter({ hasText: name })).toHaveCount(0);
  expect((await buyerNow(page, id)).stage).toBe("inspection_completed");
});

test("the Owner gives a new buyer to a rep, who then sees them", async ({ page, browser }) => {
  await signIn(page, SEEDED.owner);
  await expect(page).toHaveURL(/\/dashboard/);
  const name = `QA New ${stamp()}`;
  await addBuyer(page.request, name, { enquiredAt: "2020-01-02T09:00:00Z" });
  await openToday(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("button", { name: "Give to a rep" }).click();
  await sheet(page).getByRole("button", { name: /^Ngozi Eze/ }).click();
  await expect(rowOf(page, name)).toHaveCount(0);

  const rep = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signIn(rep, "rep2@example.com");
  await expect(rep).toHaveURL(/\/today$/);
  await expect(rep.getByText(name).filter(visible).first()).toBeVisible();
});

test("someone else dealt with the buyer first: the open row says what happened", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(heading(page)).toHaveText(greeting());
  const name = `QA Shared ${stamp()}`;
  const id = await addBuyer(page.request, name, overdue());
  await openToday(page);
  await expect(rowOf(page, name)).toHaveCount(1);
  await write(page.request, "post", `/buyers/${id}/calls`, { direction: "outbound", outcome: "answered", startedAt: new Date().toISOString(), followUp: { choice: "set", nextAction: "Later", nextActionAt: new Date(Date.now() + 9 * DAY_MS).toISOString() } });
  const button = rowOf(page, name).getByRole("button", { expanded: false }).first();
  if (await button.count()) await button.click();
  await expect(rowOf(page, name)).toContainText(/ called at .+ Nothing is due for this buyer any more\./);
  await rowOf(page, name).getByRole("button", { name: "Go on" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
});
