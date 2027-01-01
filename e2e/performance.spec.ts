import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { AiMetrics, CollectionsMetrics, RepsMetrics, SalesMetrics, SourcesMetrics } from "../src/types/metrics";
import { AiSuggestionKind, BuyerSource, CampaignPlatform, ComparisonBasis, RateStep } from "../src/utils/enum";
import { clearServerFaults, greeting, openMenu, SEEDED, setServerFaults, signIn } from "./helpers";

// Phase 7 (16 §11): Performance for the Owner, My figures for a rep.
const signedIn = async (page: Page, email = SEEDED.owner) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() }).filter({ visible: true })).toBeVisible();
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
// The form's own box, by its whole name: a page just left is still there for a
// moment, and its lists and charts have the same words in their names.
const figureBox = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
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
  await expect(page.getByRole("heading", { level: 1, name: "Performance" }).filter({ visible: true })).toBeVisible();
  const before = await figure(page, "enquiries", "Enquiries");
  const bookedBefore = await figure(page, "inspections_booked", "Inspections booked");
  const name = `QA Enquiry ${Date.now()}`;
  await newBuyer(page, name);
  await page.reload();
  expect(await figure(page, "enquiries", "Enquiries")).toBe(before + 1);
  expect(await figure(page, "inspections_booked", "Inspections booked")).toBe(bookedBefore);

  await card(page, "enquiries").getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Enquiries" }).filter({ visible: true })).toBeVisible();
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
  await expect(page.getByRole("heading", { level: 1, name }).filter({ visible: true })).toBeVisible();
});

test("dates: a quick choice, chosen dates, and dates that can't be", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance");
  const dates = page.getByRole("combobox", { name: "Dates" });
  await expect(dates).toHaveValue("this_month");
  // This company started today, so there is no earlier month to compare with.
  await expect(page.getByText(/^1.*\. No figures for \w+ \d{4}\./).filter({ visible: true })).toBeVisible();
  await dates.selectOption({ label: "Last month" });
  await expect(page).toHaveURL(/from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}/);
  await expect(page.getByRole("combobox", { name: "Dates" }).filter({ visible: true })).toHaveValue("last_month");

  await page.getByRole("combobox", { name: "Dates" }).selectOption({ label: "Choose dates" });
  await page.getByLabel("First day").fill("2026-03-10");
  await page.getByLabel("Last day").fill("2026-03-01");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "after the last" }).filter({ visible: true })).toBeVisible();
  await page.getByLabel("Last day").fill("2099-03-01");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "up to today" }).filter({ visible: true })).toBeVisible();
  await page.getByLabel("Last day").fill("2026-03-14");
  await page.getByRole("button", { name: "Show these dates" }).click();
  await expect(page).toHaveURL(/from=2026-03-10&to=2026-03-14/);
  await expect(page.getByText(/^10–14 March 2026\. No figures for 5–9 March 2026/).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nothing in these dates yet" }).filter({ visible: true })).toBeVisible();
  // Typed by hand and wrong: ignored, or said plainly.
  await page.goto("/performance?from=2026-02-31&to=2026-03-01");
  await expect(page.getByRole("alert").filter({ hasText: "real date" }).filter({ visible: true })).toBeVisible();
});

test("every figure says what it means", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance");
  await page.getByRole("button", { name: "What does Qualified buyers mean?" }).click();
  const sheet = page.getByRole("dialog", { name: "Qualified buyers" });
  await expect(sheet).toContainText("Each buyer counts once");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "What does Qualified buyers mean?" }).filter({ visible: true })).toBeFocused();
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
  await expect(theirs.getByRole("heading", { level: 1, name: "My figures" }).filter({ visible: true })).toBeVisible();
  const mine = await figure(theirs, "enquiries", "Enquiries");
  expect(mine).toBeGreaterThan(0);
  await card(theirs, "enquiries").getByRole("link").click();
  await expect(theirs.getByTestId("metric-count")).toHaveText(mine === 1 ? "1 person" : `${mine} people`);
  await expect(theirs.getByText("A buyer now with another rep").filter({ visible: true }).first()).toBeVisible();
  await expect(theirs.getByText(moved)).toHaveCount(0);

  for (const person of [other.id, "none"]) {
    for (const path of [`/performance?person=${person}`, `/performance/list?metric=enquiries&person=${person}`]) {
      await theirs.goto(path);
      await expect(theirs.getByRole("alert").filter({ hasText: "Not found" }).filter({ visible: true })).toBeVisible();
      await expect(theirs.locator("[data-metric]")).toHaveCount(0);
    }
  }
  await theirs.context().close();
  // The Owner sees the same buyer by name.
  await page.goto(`/performance/list?metric=enquiries&person=${rep.id}`);
  await expect(page.getByRole("link", { name: new RegExp(moved) }).filter({ visible: true })).toBeVisible();
});

test("when the figures can't be read it says so, and Try again reads them", async ({ page }) => {
  await signedIn(page);
  await setServerFaults(page.request, [{ path: "/metrics/sales", status: 500 }]);
  let fail = true;
  await page.route("**/api/v1/metrics/sales*", (route) => (fail ? route.fulfill({ status: 503, json: { description: "Service temporarily unavailable, please try again." } }) : route.continue()));
  await page.goto("/performance");
  const alert = page.getByRole("alert").filter({ hasText: "temporarily unavailable" });
  await expect(alert).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Performance" }).filter({ visible: true })).toBeVisible();
  fail = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(card(page, "enquiries")).toBeVisible();
  await clearServerFaults(page.request);
});

// Answers a browser read with these figures, so the screen shows a state the
// test company can't be in.
const answerWith = async <T = SalesMetrics>(page: Page, change: (data: T) => void, path = "/metrics/sales") => {
  const data = (await api(page, "GET", path)) as T;
  change(data);
  await setServerFaults(page.request, [{ path, status: 500 }]);
  await page.route(`**/api/v1${path}*`, (route) => route.fulfill({ json: { data } }));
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
    await expect(page.getByText("1–20 August 2026, compared with 1–20 July 2026").filter({ visible: true })).toBeVisible();
    await expect(card(page, "enquiries")).toContainText("2 more than 1–20 July");
    await expect(card(page, "qualified")).toContainText("The same as 1–20 July");
    await expect(card(page, "inspections_booked")).toContainText("1 fewer than 1–20 July");
    await expect(page.getByText("28 per 100 qualified (7 of 25)").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Average 4 h 20 min").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Half were reached within 4 h.").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Faster by 19 h 40 min than 1–20 July").filter({ visible: true })).toBeVisible();
    const amount = card(page, "sales_value").getByRole("link");
    await expect(amount).toHaveText("₦12,345,678,900");
    expect((await amount.boundingBox())!.height).toBeLessThanOrEqual(48);
    await noSideways(page);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/sales-${width}.png`, fullPage: true });
    await clearServerFaults(page.request);
  });
}

// Collections (16 §6, §11.1).
const M = 100_000_000;
const lagosToday = () => new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
const amountOf = async (page: Page, metric: string) => {
  await expect(card(page, metric)).toBeVisible();
  return Number((await card(page, metric).locator(".text-c24").innerText()).replace(/[^\d.]/g, ""));
};
const newSale = async (page: Page, name: string) => {
  const buyer = await newBuyer(page, name);
  const { estate } = await api(page, "POST", "/estates", { name: `${name} Estate` });
  const { unit } = await api(page, "POST", "/units", { estateId: estate.id, label: `${name} Plot`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 10 * M });
  const { sale } = await api(page, "POST", "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: lagosToday(), firstDueDate: "2099-01-01", terms: { depositType: "fixed", depositMinor: 2 * M, instalmentCount: 1, instalmentAmountRule: "equal_split" } });
  return { buyerId: buyer.id, saleId: sale.id as string };
};

test("collected: only confirmed money counts, a reversal takes it off, and it equals Collections", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance");
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Collections" }).click();
  await expect(page).toHaveURL(/section=collections/);
  const [collected, outstanding] = [await amountOf(page, "collected"), await amountOf(page, "outstanding")];
  const name = `QA Money ${Date.now()}`;
  const { buyerId, saleId } = await newSale(page, name);
  const { payment } = await api(page, "POST", "/payments", { buyerId, saleId, amountMinor: M, paidAt: lagosToday(), method: "bank_transfer" });
  await page.reload();
  // The new sale is owed; the payment waits.
  expect([await amountOf(page, "collected"), await amountOf(page, "outstanding")]).toEqual([collected, outstanding + 10_000_000]);
  await expect(card(page, "waiting_to_be_verified")).toBeVisible();

  await api(page, "POST", `/payments/${payment.id}/confirm`, {});
  await page.reload();
  expect([await amountOf(page, "collected"), await amountOf(page, "outstanding")]).toEqual([collected + 1_000_000, outstanding + 9_000_000]);
  const { totals } = await api(page, "GET", "/collections");
  expect(Math.round((collected + 1_000_000) * 100)).toBe(totals.collectedMinor);
  expect(Math.round((await amountOf(page, "overdue")) * 100)).toBe(totals.overdueMinor);

  await card(page, "collected").getByRole("link").click();
  await expect(page.getByTestId("metric-count")).toContainText(`${totals.collectedCount === 1 ? "1 payment makes" : `${totals.collectedCount} payments make`} up ₦${(collected + 1_000_000).toLocaleString("en")}`);
  await page.getByRole("list", { name: "Collected" }).getByRole("link").filter({ hasText: name }).click();
  await expect(page).toHaveURL(new RegExp(`/payments/${payment.id}`));

  await api(page, "POST", `/payments/${payment.id}/reverse`, { amountMinor: M, reason: "Bank recall" });
  await page.goto("/performance?section=collections");
  expect([await amountOf(page, "collected"), await amountOf(page, "outstanding")]).toEqual([collected, outstanding + 10_000_000]);
});

test("a rep's money: the line about buyers who moved, and only their own", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await page.goto("/performance?section=collections");
  await expect(page.getByText("Money follows the buyer's rep today. Sales stay with the rep who made them.").filter({ visible: true })).toBeVisible();
  const { totals } = await api(page, "GET", "/collections");
  expect(Math.round((await amountOf(page, "collected")) * 100)).toBe(totals.collectedMinor);
  expect(Math.round((await amountOf(page, "overdue")) * 100)).toBe(totals.overdueMinor);
});

for (const width of [390, 768, 1280]) {
  test(`money, in words, with very large amounts at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    const big = 1_234_567_890_000;
    await answerWith<CollectionsMetrics>(
      page,
      (data) => {
        data.period = { ...data.period, from: "2026-08-01", to: "2026-08-20", today: "2026-08-20", comparison: { from: "2026-07-01", to: "2026-07-20", basis: ComparisonBasis.Measured } };
        Object.assign(data, { asOf: "2026-08-20", collectedCount: 12, coveredMinor: M, coveredSales: 1, reminders: { stillOpen: 1, isCompared: false }, now: { at: data.now.at, waitingMinor: big, waitingCount: 3 } });
        data.figures.collected = { value: big, earlier: big - M, difference: M };
        data.figures.refunded = { value: M, earlier: M, difference: 0 };
        data.figures.kept_after_refunds = { value: big - M };
        data.figures.outstanding = { value: big, earlier: big + M, difference: -M };
        data.figures.overdue = { value: 5 * M, earlier: 3 * M, difference: 3 * M };
        data.figures.overdue_buyers = { value: 1, earlier: 1, difference: 0 };
        data.figures.reminded = { value: 2 };
        data.figures.paid_after_reminder = { value: 1 };
      },
      "/metrics/collections"
    );
    await page.goto("/performance?section=collections");
    await expect(card(page, "collected")).toContainText("₦1,000,000 more than 1–20 July");
    await expect(card(page, "collected")).toContainText("From 12 payments");
    await expect(card(page, "kept_after_refunds").getByRole("link")).toHaveCount(0);
    await expect(card(page, "outstanding")).toContainText("₦1,000,000 less than 1–20 July");
    await expect(card(page, "overdue")).toContainText("₦3,000,000 more than 1–20 July");
    await expect(card(page, "overdue")).toContainText("The comparison includes payments being checked.");
    await expect(card(page, "overdue")).toContainText("₦1,000,000 more is covered by payments being checked.");
    await expect(page.getByRole("heading", { name: "Owed today" }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "2 overdue buyers were reminded." }).filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "1 paid within 14 days after." }).filter({ visible: true })).toBeVisible();
    await expect(page.getByText("Not compared yet: 1 buyer is still inside the 14 days.").filter({ visible: true })).toBeVisible();
    expect((await card(page, "collected").getByRole("link").boundingBox())!.height).toBeLessThanOrEqual(48);
    await noSideways(page);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/collections-${width}.png`, fullPage: true });
    await clearServerFaults(page.request);
  });
}

// Reps (16 §8).
test("reps: a move takes the money and leaves the enquiry and the sale; a name opens that person's own page", async ({ page }) => {
  await signedIn(page);
  const team = await people(page);
  const [from, to] = [SEEDED.rep, "rep2@example.com"].map((email) => team.find((user) => user.email === email)!);
  const read = async () => {
    const { people: rows, everyone } = (await api(page, "GET", "/metrics/reps")) as RepsMetrics;
    return { from: rows.find((row) => row.id === from.id)!, to: rows.find((row) => row.id === to.id)!, everyone };
  };
  const { buyerId } = await newSale(page, `QA Moves ${Date.now()}`);
  await api(page, "PATCH", `/buyers/${buyerId}/assignment`, { assignedUserId: from.id });
  const before = await read();
  await api(page, "PATCH", `/buyers/${buyerId}/assignment`, { assignedUserId: to.id });
  const after = await read();
  expect(after.from.outstandingMinor).toBe(before.from.outstandingMinor - 10 * M);
  expect(after.to.outstandingMinor).toBe(before.to.outstandingMinor + 10 * M);
  expect([after.from.enquiries, after.from.purchases]).toEqual([before.from.enquiries, before.from.purchases]);
  expect(after.everyone).toEqual(before.everyone);

  await page.goto("/performance?section=reps");
  await expect(page.getByText("Reps get different buyers and different numbers of them.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Money follows the buyer's rep today. Sales stay with the rep who made them.").filter({ visible: true })).toBeVisible();
  const cards = page.getByRole("list", { name: "Reps" }).getByRole("listitem");
  await expect(cards.first()).toContainText("Everyone");
  const names = (await cards.getByRole("link").allInnerTexts()).filter((name) => name !== "No rep");
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  await expect(page.getByText(/rank|best|worst|top|score/i).filter({ visible: true })).toHaveCount(0);
  const owner = after.to;
  await cards.getByRole("link", { name: owner.name }).click();
  await expect(page).toHaveURL(new RegExp(`person=${to.id}`));
  await expect(page.getByText(`Showing ${owner.name}`).filter({ visible: true })).toBeVisible();
  expect(await figure(page, "enquiries", "Enquiries")).toBe(owner.enquiries);
});

test("a rep has no Reps section, and typing its address shows nobody", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await page.goto("/performance?section=reps");
  await expect(page.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Reps" })).toHaveCount(0);
  await expect(page.getByText("Everyone")).toHaveCount(0);
});

for (const width of [390, 768, 1280]) {
  test(`30 reps with very large amounts at ${width} px: ten at a time, everyone's first`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    const big = 1_234_567_890_000;
    await answerWith<RepsMetrics>(
      page,
      (data) => {
        const row = { ...data.everyone, enquiries: 1234, valueMinor: big, collectedMinor: big, outstandingMinor: big, overdueMinor: big, firstContactMinutes: 3000 };
        data.everyone = row;
        data.people = Array.from({ length: 30 }, (_, index) => ({ ...row, id: String(index).padStart(24, "0"), name: `Oluwadamilola Adebayo-Williams ${String(index + 1).padStart(2, "0")}`, hasAccess: index !== 1, firstContactMinutes: index === 2 ? null : 14_279 }));
        data.noRep = { ...row, purchases: 0 };
      },
      "/metrics/reps"
    );
    await page.goto("/performance?section=reps");
    const names = page.getByRole("link", { name: /^Oluwadamilola/ }).filter({ visible: true });
    // A desktop has two tables: the work, and the money.
    const times = width >= 1280 ? 2 : 1;
    await expect(names).toHaveCount(10 * times);
    await expect(page.getByText("Everyone").filter({ visible: true })).toHaveCount(times);
    await expect(page.getByText("No longer has access").filter({ visible: true })).toHaveCount(times);
    await expect(page.getByText("None timed").filter({ visible: true })).toHaveCount(1);
    await noSideways(page);
    expect(await page.evaluate(() => [...document.querySelectorAll("table")].filter((table) => table.offsetParent && table.scrollWidth > table.parentElement!.clientWidth).length)).toBe(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/reps-${width}.png`, fullPage: true });
    for (let shown = 20; shown <= 40; shown += 10) await page.getByRole("button", { name: "Show more" }).click();
    await expect(names).toHaveCount(30 * times);
    await expect(page.getByRole("link", { name: "No rep" }).filter({ visible: true })).toHaveCount(times);
    await expect(page.getByRole("button", { name: "Show more" })).toHaveCount(0);
    await noSideways(page);
    await clearServerFaults(page.request);
  });
}

// Sources and campaigns (16 §7).
test("sources: a campaign's enquiry, visit and ad spend, and what each cost", async ({ page }) => {
  await signedIn(page);
  const name = `QA Campaign ${Date.now()}`;
  const { campaign } = await api(page, "POST", "/campaigns", { name, platform: "tiktok", destinationChannel: "whatsapp", destinationPhone: "0803 100 2000", leadCaptureMethod: "tracked_link" });
  await page.goto("/performance?section=sources");
  const costs = page.getByRole("list", { name: "Since each campaign began" }).getByRole("listitem").filter({ hasText: name });
  await expect(costs).toContainText("No enquiries yet");
  await expect(costs).not.toContainText("₦0");

  // Ad spend is typed on the campaign's own form.
  await costs.getByRole("link", { name: `Add ad spend for ${name}` }).click();
  await page.getByRole("textbox", { name: /ad spend/i }).fill("100000");
  await page.getByRole("button", { name: /save/i }).click();
  await expect(page.getByRole("heading", { level: 1, name }).filter({ visible: true })).toBeVisible();
  for (const person of ["One", "Two", "Three"]) await api(page, "POST", "/buyers", { name: `Lead ${person} ${name.replace("QA ", "")}`, phone: `0810${String(++phone % 10_000_000).padStart(7, "0")}`, source: "facebook", campaignId: campaign.id, confirmSimilar: true });
  await page.goto("/performance?section=sources");
  await expect(costs).toContainText("₦100,000");
  // 100,000 / 3, to the nearest naira.
  await expect(costs).toContainText("₦33,333");
  await expect(costs).toContainText("3 enquiries");
  await expect(costs).toContainText("No sales yet");
  // The first touch decides, not the source typed.
  const { sources, everything, campaigns, noCampaign } = (await api(page, "GET", "/metrics/sources")) as SourcesMetrics;
  expect(sources.find((row) => row.source === "tiktok")!.enquiries).toBeGreaterThanOrEqual(3);
  expect(sources.reduce((sum, row) => sum + row.enquiries, 0)).toBe(everything.enquiries);
  expect(campaigns.reduce((sum, row) => sum + row.enquiries, noCampaign.enquiries)).toBe(everything.enquiries);
  await expect(page.getByRole("list", { name: "By source" }).getByRole("listitem").filter({ hasText: "Other or not known" }).filter({ visible: true })).toBeVisible();
  await costs.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name }).filter({ visible: true })).toBeVisible();
});

for (const width of [390, 768, 1280]) {
  test(`sources with very large amounts at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    const big = 1_234_567_890_000;
    await answerWith<SourcesMetrics>(
      page,
      (data) => {
        const row = { enquiries: 1234, qualified: 123, completed: 45, purchases: 12, valueMinor: big, collectedMinor: big };
        const names = ["Lekki Launch December Billboard and Radio", "Removed one"].map((name, index) => ({ id: String(index).padStart(24, "0"), name, platform: "facebook" as CampaignPlatform, ...(index === 1 && { isRemoved: true as const }) }));
        Object.assign(data, {
          everything: row, noCampaign: row, sources: Object.values(BuyerSource).map((source) => ({ source, ...row })), campaigns: names.map((name) => ({ ...name, ...row })),
          costs: [{ ...names[0], spentMinor: big, enquiries: 1, completed: 1, sales: 1, perEnquiryMinor: big, perInspectionMinor: big, perSaleMinor: big }, { ...names[1], enquiries: 2, completed: 0, sales: 0 }],
        });
      },
      "/metrics/sources"
    );
    await page.goto("/performance?section=sources");
    for (const text of ["Other or not known", "Imported", "No campaign", "Lekki Launch December Billboard and Radio"]) await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
    await noSideways(page);
    // Nothing cut off inside a table either.
    expect(await page.evaluate(() => [...document.querySelectorAll("table")].filter((table) => table.offsetParent && table.scrollWidth > table.parentElement!.clientWidth).length)).toBe(0);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/sources-${width}.png`, fullPage: true });
    await clearServerFaults(page.request);
  });
}

// 16 §9: figures typed for a month before Estapath. The company's own are typed
// for February, a month no other test here looks at.
test("the Owner types a month from before Estapath, and the next month is compared with it", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance?from=2026-03-01&to=2026-03-31");
  await expect(page.getByText("March 2026. No figures for February 2026.").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "Add them to compare" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Figures from before Estapath" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Month" }).filter({ visible: true })).toHaveValue("2026-02");
  const save = page.getByRole("button", { name: "Save these figures" });
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "at least one" }).filter({ visible: true })).toBeVisible();
  await figureBox(page, "Enquiries").fill("five");
  await save.click();
  await expect(page.getByRole("alert").filter({ hasText: "Enquiries: type a whole number" }).filter({ visible: true })).toBeVisible();
  await figureBox(page, "Enquiries").fill("5");
  await figureBox(page, "Average hours to first contact").fill("10");
  await figureBox(page, "Collected in the month").fill("4,000,000");
  await save.click();

  await expect(page).toHaveURL(/\/performance\?from=2026-03-01&to=2026-03-31/);
  await expect(page.getByText("March 2026, compared with the figures typed for February 2026.").filter({ visible: true })).toBeVisible();
  await page.goto("/performance?section=collections&from=2026-03-01&to=2026-03-31");
  await expect(card(page, "collected")).toContainText("4,000,000 less than February");
  // Not typed: nothing is said, and never "0".
  await expect(card(page, "outstanding")).not.toContainText("February");

  // Corrected: what was typed is there, and emptying a box takes it away.
  await page.getByRole("link", { name: "Change them" }).click();
  await expect(figureBox(page, "Enquiries")).toHaveValue("5");
  await expect(figureBox(page, "Average hours to first contact")).toHaveValue("10");
  await expect(figureBox(page, "Collected in the month")).toHaveValue("4000000");
  await figureBox(page, "Collected in the month").fill("");
  await save.click();
  await expect(page).toHaveURL(/section=collections/);
  await expect(card(page, "collected")).toBeVisible();
  await expect(card(page, "collected")).not.toContainText("February");
  await page.goto("/settings/activity");
  await expect(page.getByText(/Typed figures for February 2026\. Collected in the month: \D*4,000,000 → not known/).filter({ visible: true }).first()).toBeVisible();
});

test("part of a month beside a whole typed one, for one person; a rep sees it but can't type it", async ({ page, browser }) => {
  await signedIn(page);
  const rep = (await people(page)).find((user) => user.email === "rep2@example.com")!;
  await page.goto(`/performance?person=${rep.id}`);
  await page.getByRole("link", { name: "Add them to compare" }).click();
  await expect(page.getByRole("combobox", { name: "Whose figures" }).filter({ visible: true })).toHaveValue(rep.id);
  await figureBox(page, "Enquiries").fill("24");
  await figureBox(page, "Overdue follow-ups at the end of the month").fill("7");
  await page.getByRole("button", { name: "Save these figures" }).click();
  await expect(page).toHaveURL(new RegExp(`/performance\\?person=${rep.id}`));
  await expect(card(page, "enquiries")).toContainText(/\w+ \d{4}, whole month: 24/);
  await expect(card(page, "overdue_follow_ups")).toContainText(/the 7 typed for \w+ \d{4}/);

  const theirs = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signedIn(theirs, "rep2@example.com");
  await theirs.goto("/performance");
  await expect(card(theirs, "enquiries")).toContainText(/whole month: 24/);
  await expect(theirs.getByRole("link", { name: "Change them" })).toHaveCount(0);
  await theirs.goto("/performance/earlier");
  await expect(theirs.getByRole("alert").filter({ hasText: "You do not have access to this." }).filter({ visible: true })).toBeVisible();
  await expect(theirs.getByRole("button", { name: "Save these figures" })).toHaveCount(0);
  await theirs.context().close();
});

test("a month Estapath has can't be typed, and two people at once don't undo each other", async ({ page }) => {
  await signedIn(page);
  await page.goto("/performance/earlier?month=2030-01");
  await expect(page.getByText(/^Estapath already has January 2030\. The latest month you can type is/).filter({ visible: true })).toBeVisible();
  await page.getByRole("combobox", { name: "Month" }).selectOption({ label: "January 2026" });
  await figureBox(page, "Purchases").fill("3");
  await api(page, "PUT", "/metrics/baselines/2026-01", { version: 0, metrics: { purchases: 9 } });
  await page.getByRole("button", { name: "Save these figures" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Someone else changed these figures" }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Show the latest figures" }).click();
  await expect(figureBox(page, "Purchases")).toHaveValue("9");
  await expect(page.getByRole("combobox", { name: "Month" }).filter({ visible: true })).toHaveValue("2026-01");
});

for (const width of [390, 768, 1280]) {
  test(`the form for a typed month at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page);
    await page.goto("/performance/earlier?month=2025-12");
    const boxes = page.locator("form input");
    await expect(boxes).toHaveCount(11);
    for (const box of await boxes.all()) {
      expect(await box.getAttribute("placeholder")).toMatch(/^e\.g\. /);
      expect((await box.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    }
    await noSideways(page);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/earlier-${width}.png`, fullPage: true });
  });
}

// 16 §10. A real drafted message, left unanswered: it is waiting, and nobody's.
test("AI: a drafted message is counted once as waiting, and a rep can't open it", async ({ page, browser }) => {
  await signedIn(page);
  const { id } = await newBuyer(page, `QA Draft ${Date.now()}`);
  const before = (await api(page, "GET", "/metrics/ai")) as AiMetrics;
  await api(page, "POST", `/buyers/${id}/message-drafts`, { purpose: "follow_up", language: "en" });
  await page.goto("/performance?section=ai");
  const drafted = page.getByRole("list", { name: "By what it suggested" }).getByRole("listitem").filter({ hasText: "Drafted message" });
  await expect(drafted).toContainText(`Waiting${(before.kinds.find((row) => row.kind === AiSuggestionKind.DraftMessage)?.waiting ?? 0) + 1}`);
  await expect(page.getByText(new RegExp(`${before.noOne.waiting + 1} still waiting\\.`)).filter({ visible: true })).toBeVisible();
  // No comparison and no score.
  await expect(page.getByText(/compared with|%/).filter({ visible: true })).toHaveCount(0);

  const theirs = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signedIn(theirs, SEEDED.rep);
  await theirs.goto("/performance?section=ai");
  await expect(theirs.getByRole("alert").filter({ hasText: /access|allowed|permission/i }).filter({ visible: true })).toBeVisible();
  await theirs.context().close();
});

for (const width of [390, 768, 1280]) {
  test(`AI with every kind at ${width} px, and nothing yet`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    await answerWith<AiMetrics>(
      page,
      (data) => {
        const answers = { used: 12_345, changed: 1_234, turnedDown: 321, notAnswered: 45, waiting: 6 };
        Object.assign(data, {
          everything: answers,
          kinds: Object.values(AiSuggestionKind).map((kind) => ({ kind, ...answers })),
          people: [{ id: "a".repeat(24), name: "Oluwadamilola Adebayo-Williams", hasAccess: false, used: 1, changed: 2, turnedDown: 3 }],
          noOne: { notAnswered: 45, waiting: 6 },
        });
      },
      "/metrics/ai"
    );
    await page.goto("/performance?section=ai");
    await expect(page.getByText("Visit notes").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("No one answered 51: 45 not answered in time, 6 still waiting.").filter({ visible: true })).toBeVisible();
    await noSideways(page);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/ai-${width}.png`, fullPage: true });
    await clearServerFaults(page.request);
    await page.unroute("**/api/v1/metrics/ai*");
    await page.goto("/performance?section=ai&from=2024-01-01&to=2024-01-31");
    await expect(page.getByText(/^When the AI reads a receipt/).filter({ visible: true })).toBeVisible();
  });
}

// 16 §11.2: the two charts. This company started this month, so it has none
// yet; six months are put in the answer.
const SIX = ["2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08"].map((month, index) => ({
  from: `${month}-01`,
  to: ["31", "30", "31", "30", "31", "20"].map((day) => `${month}-${day}`)[index],
  value: [1_234_567_890_000, 0, 5_000_000_000, 617_283_945_000, 100, 925_925_917_500][index],
  ...(index === 5 && { isSoFar: true as const }),
}));
for (const width of [390, 768, 1280]) {
  test(`the charts at ${width} px: every bar has its height, its number, its month and its link`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await signedIn(page);
    await page.goto("/performance");
    await expect(card(page, "enquiries")).toBeVisible();
    // One month only: nothing to rise or fall from.
    await expect(page.locator("[data-chart]")).toHaveCount(0);

    await answerWith<CollectionsMetrics>(page, (data) => Object.assign(data, { months: SIX }), "/metrics/collections");
    await page.goto("/performance?section=collections");
    const chart = page.getByRole("region", { name: "Collected by month" });
    const bars = chart.getByRole("link");
    await expect(bars).toHaveCount(6);
    await expect(bars.nth(0)).toHaveAccessibleName("March 2026: ₦12,345,678,900");
    await expect(bars.nth(0)).toContainText("₦12.3B");
    await expect(bars.nth(5)).toHaveAccessibleName("August 2026 so far: ₦9,259,259,175");
    await expect(bars.nth(5)).toContainText("so far");
    const heights = await chart.locator("li a > span:first-child > svg").evaluateAll((all) => all.map((bar) => bar.getBoundingClientRect().height));
    expect(heights[1]).toBe(0);
    // June is half of March, August three quarters; one naira still shows.
    expect(heights[3] / heights[0]).toBeCloseTo(0.5, 1);
    expect(heights[5] / heights[0]).toBeCloseTo(0.75, 1);
    expect(heights[4]).toBeGreaterThanOrEqual(2);
    // No number runs into the next one, or out of the card.
    const boxes = await chart.locator("li a > span:first-child > span:first-child").evaluateAll((all) => all.map((label) => label.getBoundingClientRect()).map(({ left, right }) => ({ left, right })));
    for (let index = 1; index < boxes.length; index++) expect(boxes[index].left).toBeGreaterThan(boxes[index - 1].right);
    await noSideways(page);
    if (process.env.SHOT_DIR) await chart.screenshot({ path: `${process.env.SHOT_DIR}/chart-${width}.png` });
    await bars.nth(3).click();
    await expect(page).toHaveURL(/section=collections&from=2026-06-01&to=2026-06-30/);
  });
}
