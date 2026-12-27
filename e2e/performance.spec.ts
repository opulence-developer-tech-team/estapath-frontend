import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SalesMetrics } from "../src/types/metrics";
import { ComparisonBasis, RateStep } from "../src/utils/enum";
import { clearServerFaults, greeting, openMenu, SEEDED, setServerFaults, signIn } from "./helpers";

// Phase 7 (16 §11): Performance for the Owner, My figures for a rep.
const signedIn = async (page: Page, email = SEEDED.owner) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};
const api = async (page: Page, method: string, path: string, data?: unknown) => {
  const res = await page.request.fetch(`${E2E.apiUrl}/api/v1${path}`, { method, data, headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() } });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
let phone = Date.now() % 10_000_000;
const newBuyer = async (page: Page, name: string, assignedUserId?: string) =>
  (await api(page, "POST", "/buyers", { name, phone: `0810${String(++phone % 10_000_000).padStart(7, "0")}`, source: "facebook", assignedUserId, confirmSimilar: true })).buyer as { id: string };
const card = (page: Page, metric: string) => page.locator(`[data-metric="${metric}"]`).filter({ visible: true });
const figure = async (page: Page, metric: string, label: string) => {
  const link = card(page, metric).getByRole("link", { name: new RegExp(`^${label}: `) });
  await expect(card(page, metric)).toBeVisible();
  return (await link.count()) ? Number((await link.innerText()).replace(/\D/g, "")) : 0;
};
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const people = async (page: Page) => (await api(page, "GET", "/users")).users as { id: string; email: string }[];

test("the Owner's figures: a new enquiry adds one, and its list has as many rows", async ({ page }) => {
  await signedIn(page);
  await openMenu(page, "Performance");
  await expect(page.getByRole("heading", { level: 1, name: "Performance" })).toBeVisible();
  const before = await figure(page, "enquiries", "Enquiries");
  const bookedBefore = await figure(page, "inspections_booked", "Inspections booked");
  const name = `QA Enquiry ${Date.now()}`;
  await newBuyer(page, name);
  await page.reload();
  expect(await figure(page, "enquiries", "Enquiries")).toBe(before + 1);
  expect(await figure(page, "inspections_booked", "Inspections booked")).toBe(bookedBefore);

  await card(page, "enquiries").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Enquiries" })).toBeVisible();
  await expect(page.getByTestId("metric-count")).toHaveText(`${before + 1} ${before ? "people" : "person"}`);
  const rows = page.getByRole("list", { name: "Enquiries" }).getByRole("listitem");
  const more = page.getByRole("button", { name: "Show more" });
  while ((await rows.count()) < before + 1) {
    const shown = await rows.count();
    await more.click();
    await expect(rows).not.toHaveCount(shown);
  }
  await expect(rows).toHaveCount(before + 1);
  await rows.filter({ hasText: name }).getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});

test("dates: a quick choice, chosen dates, and dates that can't be", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance");
  const dates = page.getByRole("combobox", { name: "Dates" });
  await expect(dates).toHaveValue("this_month");
  // This company started today, so there is no earlier month to compare with.
  await expect(page.getByText(/^1.* so nothing is compared\.$/).filter({ visible: true })).toBeVisible();
  await dates.selectOption({ label: "Last month" });
  await expect(page).toHaveURL(/from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}/);
  await expect(page.getByRole("combobox", { name: "Dates" })).toHaveValue("last_month");

  await page.getByRole("combobox", { name: "Dates" }).selectOption({ label: "Choose dates" });
  await page.getByLabel("First day").fill("2026-03-10");
  await page.getByLabel("Last day").fill("2026-03-01");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "after the last" })).toBeVisible();
  await page.getByLabel("Last day").fill("2099-03-01");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "up to today" })).toBeVisible();
  await page.getByLabel("Last day").fill("2026-03-14");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page).toHaveURL(/from=2026-03-10&to=2026-03-14/);
  await expect(page.getByText(/^10–14 March 2026\. No figures for 5–9 March 2026/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing in these dates yet" })).toBeVisible();
  // Typed by hand and wrong: ignored, or said plainly.
  await page.goto("/performance?from=2026-02-31&to=2026-03-01");
  await expect(page.getByRole("alert").filter({ hasText: "real date" })).toBeVisible();
});

test("every figure says what it means", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance");
  await page.getByRole("button", { name: "What does Qualified buyers mean?" }).click();
  const sheet = page.getByRole("dialog", { name: "Qualified buyers" });
  await expect(sheet).toContainText("Each buyer counts once");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "What does Qualified buyers mean?" })).toBeFocused();
});

test("a rep sees only their own, even by typing a colleague's address, and a buyer who moved away isn't named", async ({ page, browser }) => {
  await signedIn(page);
  const team = await people(page);
  const rep = team.find((user) => user.email === SEEDED.rep)!;
  const other = team.find((user) => user.email === "rep2@example.com")!;
  const moved = `QA Moved ${Date.now()}`;
  const { id } = await newBuyer(page, moved, rep.id);
  await api(page, "PATCH", `/buyers/${id}/assignment`, { assignedUserId: other.id });

  const theirs = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signedIn(theirs, SEEDED.rep);
  await openMenu(theirs, "My figures");
  await expect(theirs.getByRole("heading", { level: 1, name: "My figures" })).toBeVisible();
  const mine = await figure(theirs, "enquiries", "Enquiries");
  expect(mine).toBeGreaterThan(0);
  await card(theirs, "enquiries").getByRole("link").click();
  await expect(theirs.getByTestId("metric-count")).toHaveText(mine === 1 ? "1 person" : `${mine} people`);
  await expect(theirs.getByText("A buyer now with another rep").first()).toBeVisible();
  await expect(theirs.getByText(moved)).toHaveCount(0);

  for (const person of [other.id, "none"]) {
    for (const path of [`/performance?person=${person}`, `/performance/list?metric=enquiries&person=${person}`]) {
      await theirs.goto(path);
      await expect(theirs.getByRole("alert").filter({ hasText: "Not found" })).toBeVisible();
      await expect(theirs.locator("[data-metric]")).toHaveCount(0);
    }
  }
  await theirs.context().close();
  // The Owner sees the same buyer by name.
  await page.goto(`/performance/list?metric=enquiries&person=${rep.id}`);
  await expect(page.getByRole("link", { name: new RegExp(moved) })).toBeVisible();
});

test("when the figures can't be read it says so, and Try again reads them", async ({ page }) => {
  await signedIn(page);
  await setServerFaults(page.request, [{ path: "/metrics/sales", status: 500 }]);
  let fail = true;
  await page.route("**/api/v1/metrics/sales*", (route) => (fail ? route.fulfill({ status: 503, json: { description: "Service temporarily unavailable, please try again." } }) : route.continue()));
  await page.goto("/performance");
  const alert = page.getByRole("alert").filter({ hasText: "temporarily unavailable" });
  await expect(alert).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Performance" })).toBeVisible();
  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(card(page, "enquiries")).toBeVisible();
  await clearServerFaults(page.request);
});

// Answers a browser read with these figures, so the screen shows a state the
// test company can't be in.
const answerWith = async (page: Page, change: (data: SalesMetrics) => void) => {
  const data = (await api(page, "GET", "/metrics/sales")) as SalesMetrics;
  change(data);
  await setServerFaults(page.request, [{ path: "/metrics/sales", status: 500 }]);
  await page.route("**/api/v1/metrics/sales*", (route) => route.fulfill({ json: { data } }));
};

for (const width of [390, 768, 1280]) {
  test(`comparisons in words, a rate, and a very large amount at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    await answerWith(page, (data) => {
      data.period = { ...data.period, from: "2026-08-01", to: "2026-08-20", today: "2026-08-20", comparison: { from: "2026-07-01", to: "2026-07-20", basis: ComparisonBasis.Measured } };
      data.figures.enquiries = { value: 25, earlier: 23, difference: 2 };
      data.figures.qualified = { value: 7, earlier: 7, difference: 0 };
      data.figures.inspections_booked = { value: 2, earlier: 3, difference: -1 };
      data.figures.purchases = { value: 9, earlier: 9, difference: 0 };
      data.figures.sales_value = { value: 1_234_567_890_000, earlier: 1_134_567_890_000, difference: 100_000_000_000 };
      data.rates = Object.values(RateStep).map((step) => ({ step, count: 7, of: 25, per100: 28 }));
      data.firstContact = { average: { value: 260, earlier: 1440, difference: -1180 }, median: { value: 240 }, timed: 3 };
    });
    await page.goto("/performance");
    await expect(page.getByText("1–20 August 2026, compared with 1–20 July 2026")).toBeVisible();
    await expect(card(page, "enquiries")).toContainText("2 more than 1–20 July");
    await expect(card(page, "qualified")).toContainText("The same as 1–20 July");
    await expect(card(page, "inspections_booked")).toContainText("1 fewer than 1–20 July");
    await expect(page.getByText("28 per 100 qualified (7 of 25)")).toBeVisible();
    await expect(page.getByText("Average 4 h 20 min")).toBeVisible();
    await expect(page.getByText("Half were reached within 4 h.")).toBeVisible();
    await expect(page.getByText("Faster by 19 h 40 min than 1–20 July")).toBeVisible();
    const amount = card(page, "sales_value").getByRole("link");
    await expect(amount).toHaveText("₦12,345,678,900");
    expect((await amount.boundingBox())!.height).toBeLessThanOrEqual(48);
    await noSideways(page);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/sales-${width}.png`, fullPage: true });
    await clearServerFaults(page.request);
  });
}
