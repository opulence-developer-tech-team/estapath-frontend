import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, greeting, SEEDED, signIn } from "./helpers";

// Part 8.2, slice 2 (doc 19 §A4): many plots in one save, how their numbers
// are read (correction 8), one new price for many (correction 7), and the two
// ready payment plans.

dropReadsAtEnd(test);

const api = (path: string) => `${E2E.apiUrl}/api/v1${path}`;
const key = () => ({ "Idempotency-Key": crypto.randomUUID() });
const form = (page: Page, name: string) => page.getByRole("form", { name });
const rows = (page: Page) => page.getByRole("list", { name: "Units" }).filter({ visible: true }).locator("li");
const snackbar = (page: Page, text: string) => page.getByText(text, { exact: true }).filter({ visible: true });

const newEstate = async (page: Page, name: string, labels: string[] = [], priceMinor = 15_000_000_00) => {
  const created = await page.request.post(api("/estates"), { headers: key(), data: { name: `${name} ${Date.now()}`, location: { region: "Lagos" } } });
  expect(created.status()).toBe(201);
  const id = (await created.json()).data.estate.id as string;
  if (labels.length) {
    const units = labels.map((label) => ({ label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor }));
    expect((await page.request.post(api("/units/many"), { headers: key(), data: { estateId: id, units } })).status()).toBe(201);
  }
  return id;
};

test.beforeEach(async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
});

test("two groups of plots go in with one save, and the screen says what it understood", async ({ page }) => {
  await page.goto(`/estates/${await newEstate(page, "Many")}`);
  await page.getByRole("button", { name: "Add many" }).click();
  const many = form(page, "Add many plots or houses");

  await many.getByLabel("Plot or house numbers").fill("A-01 to A-30");
  await many.getByLabel("Size", { exact: true }).fill("500");
  await many.getByLabel("Price (NGN)").fill("15,000,000");
  await expect(many.getByText("30 plots: A-01 to A-30, 500 m², ₦15,000,000 each")).toBeVisible();

  await many.getByRole("button", { name: "Add plots at another price" }).click();
  const second = many.getByRole("group", { name: "Group 2" });
  await second.getByLabel("Plot or house numbers").fill("B-1, B-2, a-07");
  await second.getByLabel("Size", { exact: true }).fill("600");
  await second.getByLabel("Price (NGN)").fill("18000000");

  // A number in both groups, in another letter case: nothing is sent.
  await many.getByRole("button", { name: /^Save/ }).click();
  await expect(many.getByRole("alert")).toContainText("is in the list twice");
  await second.getByLabel("Plot or house numbers").fill("B-1, B-2");
  await many.getByRole("button", { name: "Save 32 plots" }).click();

  await expect(many).toHaveCount(0);
  await expect(snackbar(page, "32 added.")).toBeVisible();
  await expect(rows(page)).toHaveCount(32);
  await expect(rows(page).first()).toContainText("A-01");
  await expect(rows(page).last()).toContainText("₦18,000,000");
});

test("“1-20” is twenty plots or one, as the person says; a taken number saves nothing", async ({ page }) => {
  const id = await newEstate(page, "Doubt", ["3"]);
  await page.goto(`/estates/${id}`);
  await page.getByRole("button", { name: "Add many" }).click();
  const many = form(page, "Add many plots or houses");
  await many.getByLabel("Size", { exact: true }).fill("500");
  await many.getByLabel("Price (NGN)").fill("15000000");

  const numbers = many.getByLabel("Plot or house numbers");
  await numbers.fill("A-1 to B-30");
  await expect(many.getByText(/goes across two letters/)).toBeVisible();
  await numbers.fill("A-30 to A-1");
  await expect(many.getByText(/runs backwards/)).toBeVisible();

  await numbers.fill("1-20");
  await expect(many.getByText("“1-20” is read as 20 plots, 1 to 20.")).toBeVisible();
  await many.getByRole("button", { name: "Save 20 plots" }).click();
  await expect(many.getByRole("alert")).toHaveText("Nothing was saved. This estate already has 3.");

  await many.getByRole("button", { name: "It is one plot called 1-20" }).click();
  await expect(many.getByRole("button", { name: "Save 1 plot" })).toBeVisible();
  await many.getByRole("button", { name: "It is 20 plots, 1 to 20" }).click();
  await expect(many.getByRole("button", { name: "Save 20 plots" })).toBeVisible();
  await many.getByRole("button", { name: "It is one plot called 1-20" }).click();
  await many.getByRole("button", { name: "Save 1 plot" }).click();
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).filter({ hasText: "1-20" })).toHaveCount(1);
});

test("rows pasted from Excel are shown as read, and a bad one says why", async ({ page }) => {
  await page.goto(`/estates/${await newEstate(page, "Paste")}`);
  await page.getByRole("button", { name: "Add many" }).click();
  const many = form(page, "Add many plots or houses");
  await many.getByText("Paste from Excel").click();
  const sheet = many.getByLabel("Rows from your sheet");
  await sheet.fill("Plot\tSize\tPrice\nC-1\t450\t₦12,000,000\nC-2\tbig\t12000000\nC-3\t450\t12,500,000");
  await expect(many.getByText("The size isn't a number.")).toBeVisible();
  await many.getByRole("button", { name: /^Save/ }).click();
  await expect(many.getByRole("alert")).toContainText("Correct or remove the row");

  await sheet.fill("C-1\t450\t₦12,000,000\nC-2\t450\t12000000\nC-3\t450\t12,500,000");
  await many.getByRole("button", { name: "Save 3 plots" }).click();
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).last()).toContainText("₦12,500,000");
});

test("one new price for many plots; if somebody changed one meanwhile, nothing is saved", async ({ page }) => {
  const labels = Array.from({ length: 30 }, (_, index) => `A-${index + 1}`);
  const id = await newEstate(page, "Prices", labels);
  await page.goto(`/estates/${id}`);
  await page.getByRole("button", { name: "Change prices" }).click();
  const change = form(page, "Change the price of many");
  await change.getByLabel("New price of each (NGN)").fill("16,500,000");
  await expect(change.getByText("30 plots: ₦15,000,000 becomes ₦16,500,000")).toBeVisible();

  // Somebody else changes A-7 while the form is open.
  const listed = (await (await page.request.get(api(`/units?estateId=${id}`))).json()).data.units as { id: string; label: string }[];
  const seven = listed.find((unit) => unit.label === "A-7")!;
  expect((await page.request.patch(api(`/units/${seven.id}`), { data: { label: "A-7", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 19_000_000_00 } })).status()).toBe(200);

  await change.getByRole("button", { name: "Change 30 prices" }).click();
  await expect(change.getByRole("alert")).toContainText("No price was changed.");
  await expect(change.getByRole("alert")).toContainText("A-7");

  // The list was read again: the form now shows both prices, and by hand works.
  await expect(change.getByText("1 plot: ₦19,000,000 becomes ₦16,500,000")).toBeVisible();
  await change.getByText("Choose them").click();
  await change.getByLabel("Find a number").fill("a1");
  await change.getByRole("checkbox", { name: /^A-1 / }).check();
  await change.getByRole("checkbox", { name: /^A-12 / }).check();
  await change.getByRole("button", { name: "Change 2 prices" }).click();
  await expect(change).toHaveCount(0);
  await expect(snackbar(page, "2 prices changed.")).toBeVisible();
  await expect(rows(page).filter({ hasText: "₦16,500,000" })).toHaveCount(2);
  await expect(rows(page).filter({ hasText: "₦15,000,000" })).toHaveCount(27);
});

test("the two ready payment plans name themselves", async ({ page }) => {
  await page.goto(`/estates/${await newEstate(page, "Plans")}/payment-plans`);
  const plans = page.getByRole("list", { name: "Payment plans" });
  const add = form(page, "Add a payment plan");

  await page.getByRole("button", { name: "Add plan" }).click();
  await add.getByLabel("Deposit (%)").fill("30");
  await expect(add.getByLabel("Plan name")).toHaveValue("30% deposit, 12 months");
  await add.getByLabel("Number of monthly instalments").fill("6");
  await add.getByRole("button", { name: "Add plan" }).click();
  await expect(add).toHaveCount(0);
  await expect(plans.locator("li").filter({ hasText: "30% deposit, 6 months" })).toContainText("6 monthly instalments, the balance split equally");

  await page.getByRole("button", { name: "Add plan" }).click();
  await add.getByText("Everything at once").click();
  await expect(add.getByLabel("Deposit (%)")).toHaveCount(0);
  await add.getByRole("button", { name: "Add plan" }).click();
  await expect(add).toHaveCount(0);
  await expect(plans.locator("li").filter({ hasText: "Outright" })).toContainText("Nothing more: paid in full");
});
