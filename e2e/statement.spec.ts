import crypto from "crypto";
import fs from "fs";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn, watchErrors } from "./helpers";
import { shared, withoutLeaving, withShareSheet } from "./shareSheet";

// Phase 7b (17 §A5): a buyer's statement as at a day. Every scenario makes
// its own QA buyer, sale and payments.
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const daysAgo = (days: number) => new Date(Date.parse(`${today()}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
const visible = { visible: true };

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
};
const pay = async ({ request }: Page, buyerId: string, saleId: string | undefined, naira: number, confirm = true) => {
  const { payment } = await write(request, "/payments", { buyerId, saleId, amountMinor: naira * 100, paidAt: today(), method: "bank_transfer", reference: `QA ST ${naira}`, confirmDuplicate: true });
  if (confirm) await write(request, `/payments/${payment.id}/confirm`, {});
  return payment.id as string;
};
// A QA buyer with a plot: a deposit of ₦2,000,000 ten days ago, all paid.
const withSale = async (page: Page) => {
  const { request } = page;
  const name = `QA Statement ${crypto.randomBytes(4).toString("hex")}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await write(request, "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  const estates: { id: string; name: string }[] = (await read(request, "/estates")).estates;
  const { units } = await read(request, `/units?estateId=${estates.find((estate) => estate.name === "Palm Grove Estate")!.id}&status=available`);
  const unit = units[Math.floor(Math.random() * units.length)];
  const terms = { depositType: "fixed", depositMinor: 200_000_000, instalmentCount: 3, instalmentAmountRule: "equal_split" };
  const { sale } = await write(request, "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: daysAgo(10), firstDueDate: today(), terms });
  await pay(page, buyer.id, sale.id, 2_000_000);
  return { name, buyerId: buyer.id as string, saleId: sale.id as string, unitLabel: unit.label as string };
};
const question = (page: Page, name: string) => page.getByRole("dialog", { name: `Did you send it to ${name}?` });
const statements = async (page: Page, buyerId: string) => ((await read(page.request, `/buyers/${buyerId}/timeline`)).events as { message?: { purpose: string; statementOn?: string } }[]).filter((event) => event.message?.purpose === "buyer_statement");

test("from the buyer: choose the day, read it, make it, download and share it; only a Yes is recorded", async ({ page }) => {
  const errors = watchErrors(page);
  await withShareSheet(page);
  await signedIn(page);
  const { name, buyerId, saleId, unitLabel } = await withSale(page);
  await pay(page, buyerId, saleId, 750_000, false);

  await page.goto(`/buyers/${buyerId}`);
  await page.getByRole("link", { name: "Statement for the buyer" }).filter(visible).click();
  await expect(page.getByRole("heading", { level: 1, name: "Statement for the buyer" }).filter(visible)).toBeVisible();
  const paper = page.getByRole("region", { name: /^As at/ }).filter(visible);
  await expect(paper).toContainText(`For ${name}`);
  await expect(paper).toContainText(/Paid in all\s*₦2,000,000/);
  await expect(paper).toContainText("A payment of ₦750,000 dated");
  await expect(paper).toContainText("It is not counted above.");
  await expect(paper.getByRole("heading", { name: `${unitLabel}, Palm Grove Estate` })).toBeVisible();
  const paidRow = paper.getByText("₦2,000,000 of ₦2,000,000 paid");
  await expect(paidRow).toBeHidden();
  await paper.getByText("Show 1 paid instalment").click();
  await expect(paidRow).toBeVisible();

  // Before the sale: nothing to say, and nothing to make.
  await page.getByRole("textbox", { name: "As at" }).filter(visible).fill(daysAgo(20));
  await page.getByRole("button", { name: "Show", exact: true }).filter(visible).click();
  await expect(page.getByText("This buyer had bought and paid nothing by this day, so there is no statement.").filter(visible)).toBeVisible();
  await expect(page.getByRole("button", { name: "Make the statement to share" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "As at" }).filter(visible).fill(today());
  await page.getByRole("button", { name: "Show", exact: true }).filter(visible).click();

  const give = page.getByRole("region", { name: "Give it to the buyer" }).filter(visible);
  await give.getByRole("button", { name: "Make the statement to share" }).click();
  await expect(give).toContainText(`For ${name}, +234 809`);
  const download = page.waitForEvent("download");
  await give.getByRole("button", { name: "Download the statement" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`Statement ${today()}.pdf`);
  expect(fs.readFileSync(await file.path()).subarray(0, 5).toString()).toBe("%PDF-");

  await give.getByRole("button", { name: "Share the statement" }).click();
  await expect(question(page, name)).toBeVisible();
  expect(await shared(page)).toMatchObject([{ name: `Statement ${today()}.pdf`, type: "application/pdf" }]);
  expect(await statements(page, buyerId)).toEqual([]);
  await question(page, name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect.poll(async () => (await statements(page, buyerId)).map((event) => event.message!.statementOn)).toEqual([today()]);
  await page.goto(`/buyers/${buyerId}`);
  await expect(page.getByText(/Shared as a file · Statement as at/).filter(visible)).toBeVisible();
  expect(errors).toEqual([]);
});

test("as text, from the sale; when the account changes first, the page says so and makes it again", async ({ page }) => {
  await withoutLeaving(page);
  await signedIn(page);
  const { name, buyerId, saleId } = await withSale(page);
  await page.goto(`/sales/${saleId}`);
  await page.getByRole("link", { name: "Statement for the buyer" }).filter(visible).click();
  const give = page.getByRole("region", { name: "Give it to the buyer" }).filter(visible);

  // The money moves between making it and fetching its file.
  let isFirst = true;
  await page.route("**/statements/*/file", async (route) => {
    if (isFirst) await pay(page, buyerId, saleId, 500_000);
    isFirst = false;
    await route.continue();
  });
  await give.getByRole("button", { name: "Make the statement to share" }).click();
  await expect(give.getByRole("alert")).toContainText("This buyer's account has changed since the statement was made.");
  await expect(give.getByRole("button", { name: "Send as text" })).toHaveCount(0);
  await give.getByRole("button", { name: "Make it again" }).click();
  await expect(page.getByRole("region", { name: /^As at/ }).filter(visible)).toContainText(/Paid in all\s*₦2,500,000/);

  await give.getByRole("button", { name: "Send as text" }).click();
  const words = give.getByLabel("The words that will be sent");
  await expect(words).toContainText("Paid in all: ₦2,500,000");
  await give.getByRole("link", { name: "Send in WhatsApp" }).click();
  await question(page, name).getByRole("button", { name: "Not sent" }).click();
  await expect(question(page, name)).toHaveCount(0);
  expect(await statements(page, buyerId)).toEqual([]);
});
