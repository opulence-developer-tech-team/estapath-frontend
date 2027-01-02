import crypto from "crypto";
import fs from "fs";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn, watchErrors } from "./helpers";
import { clickSignOut } from "./signOut";

// Phase 7b (17 Part A): the receipt we give a buyer for a payment. Every
// scenario makes its own QA buyer, sale and payment.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const write = async (request: APIRequestContext, route: string, data: unknown, method: "post" | "patch" = "post") => {
  const res = await request[method](api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
// A page left behind stays mounted, hidden.
const visible = { visible: true };
const NUMBER = /\d{3}-\d{3}-\d{3}/;

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
};

// A QA buyer who bought a unit and paid ₦2,000,000, confirmed unless asked.
const paid = async (page: Page, { sale = true, confirm = true, more = {} as Record<string, unknown> } = {}) => {
  const { request } = page;
  const name = `QA Receipt ${crypto.randomBytes(4).toString("hex")}`;
  const { buyer } = await write(request, "/buyers", { name, phone: localPhone(), source: "referral", confirmSimilar: true, ...more });
  let saleId: string | undefined;
  let unitLabel = "";
  if (sale) {
    const estates: { id: string; name: string }[] = (await read(request, "/estates")).estates;
    // A plot of its own. It was a random one of the estate's eight ₦15,000,000
    // plots and five others: on 2 January 2027 none of the eight was left for
    // sales.spec.ts.
    const estateId = estates.find((estate) => estate.name === "Palm Grove Estate")!.id;
    const { unit } = await write(request, "/units", { estateId, label: `QA-P-${crypto.randomBytes(3).toString("hex").toUpperCase()}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 18_500_000_00 });
    unitLabel = unit.label;
    const terms = { depositType: "fixed", depositMinor: 200_000_000, instalmentCount: 3, instalmentAmountRule: "equal_split" };
    saleId = (await write(request, "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: today(), firstDueDate: today(), terms })).sale.id;
  }
  const { payment } = await write(request, "/payments", { buyerId: buyer.id, saleId, amountMinor: 200_000_000, paidAt: today(), method: "bank_transfer", reference: "QA TRF 8812" });
  if (confirm) await write(request, `/payments/${payment.id}/confirm`, {});
  return { name, buyerId: buyer.id as string, saleId, unitLabel, paymentId: payment.id as string };
};

test("make a receipt from the payment, read it and download it; a second visit finds the same one", async ({ page }) => {
  const errors = watchErrors(page);
  await signedIn(page, SEEDED.owner);
  const { name, unitLabel, saleId, paymentId } = await paid(page);

  await page.goto(`/payments/${paymentId}`);
  await expect(page.getByRole("region", { name: "Receipt from the buyer" })).toContainText("No receipt was added.");
  await page.getByRole("link", { name: "Receipt for the buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Receipt for the buyer" })).toBeVisible();
  await expect(page.getByText(`No receipt has been made for ${name} yet.`).filter(visible)).toBeVisible();
  await page.getByRole("button", { name: "Make the receipt" }).filter(visible).click();

  const receipt = page.getByRole("region", { name: /^Receipt number/ }).filter(visible);
  await expect(receipt).toContainText(`For ${name}`);
  await expect(receipt.getByText("Valid", { exact: true })).toBeVisible();
  for (const words of ["₦2,000,000", "Two million naira", "Bank transfer", "QA TRF 8812", unitLabel, "It is not a tax invoice or a proof of ownership."]) await expect(receipt).toContainText(words);
  const number = (await receipt.innerText()).match(NUMBER)![0];

  const saving = page.waitForEvent("download");
  await receipt.getByRole("button", { name: `Download receipt ${number}` }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe(`Payment receipt ${number}.pdf`);
  expect(fs.readFileSync(await file.path()).subarray(0, 5).toString()).toBe("%PDF-");

  await page.reload();
  await expect(receipt).toContainText(number);
  await expect(page.getByRole("button", { name: /^Make/ }).filter(visible)).toHaveCount(0);

  // The way in from the sale.
  await page.goto(`/sales/${saleId}`);
  await page.getByRole("region", { name: "Payments" }).getByRole("link", { name: "Receipt for the buyer" }).click();
  await expect(receipt).toContainText(number);
  expect(errors).toEqual([]);
});

test("after a reversal the receipt is no longer true, and the new one replaces it", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const { paymentId } = await paid(page);
  const { receipt: old } = await write(page.request, `/payments/${paymentId}/issued-receipts`, {});
  await write(page.request, `/payments/${paymentId}/reverse`, { amountMinor: 50_000_000, reason: "QA part recalled" });

  await page.goto(`/payments/${paymentId}/receipt`);
  await expect(page.getByText(`Receipt ${old.number} is no longer true: the payment was changed after it was made.`).filter(visible)).toBeVisible();
  await page.getByRole("button", { name: "Make the new receipt" }).filter(visible).click();
  const receipt = page.getByRole("region", { name: /^Receipt number/ }).filter(visible);
  await expect(receipt).toContainText("₦1,500,000");
  await expect(receipt).toContainText(`This replaces receipt ${old.number}.`);
  const number = (await receipt.getByText(/^Receipt number/).innerText()).match(NUMBER)![0];

  const earlier = page.getByRole("region", { name: "Earlier receipts" }).filter(visible);
  await earlier.getByText(old.number).click();
  await expect(earlier.getByText("No longer valid")).toBeVisible();
  await expect(earlier).toContainText(`Replaced by receipt ${number}.`);
  await expect(earlier).toContainText("₦2,000,000");
});

test("no receipt while a payment is being checked, and another rep finds nothing", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const waiting = await paid(page, { sale: false, confirm: false });
  await page.goto(`/payments/${waiting.paymentId}`);
  await expect(page.getByRole("heading", { level: 1, name: "Payment of ₦2,000,000" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Receipt for the buyer" })).toHaveCount(0);
  await page.goto(`/payments/${waiting.paymentId}/receipt`);
  await expect(page.getByText("This payment is still being checked, so there is no receipt yet.").filter(visible)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Make/ }).filter(visible)).toHaveCount(0);

  const held = await paid(page, { sale: false });
  await write(page.request, `/payments/${held.paymentId}/issued-receipts`, {});
  await page.goto(`/payments/${held.paymentId}/receipt`);
  await expect(page.getByRole("region", { name: /^Receipt number/ }).filter(visible)).toContainText("Held for you. Not yet put towards a plot.");
  await clickSignOut(page);
  await signedIn(page, SEEDED.rep);
  await page.goto(`/payments/${held.paymentId}/receipt`);
  await expect(page.getByText("Payment not found.").filter(visible)).toBeVisible();
});

test("a file that doesn't come says so, and Try again fetches it", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const { paymentId } = await paid(page, { sale: false });
  await write(page.request, `/payments/${paymentId}/issued-receipts`, {});
  await page.route("**/issued-receipts/*/file", (route) => route.abort());
  await page.goto(`/payments/${paymentId}/receipt`);
  await expect(page.getByText("The file didn't come. Check your connection and try again.").filter(visible)).toBeVisible();
  await page.unroute("**/issued-receipts/*/file");
  await page.getByRole("button", { name: "Try again" }).filter(visible).click();
  await expect(page.getByRole("button", { name: /^Download receipt/ }).filter(visible)).toBeEnabled();
});

// 17 §A3 (29 December 2026): a buyer reads the number over the phone, and
// nobody could look it up.
test("a receipt is found by its number in the header's search, and the very one opens", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const { name, paymentId } = await paid(page, { sale: false });
  const { receipt: first } = await write(page.request, `/payments/${paymentId}/issued-receipts`, {});
  await write(page.request, `/payments/${paymentId}/reverse`, { amountMinor: 50_000_000, reason: "QA bank recall" });
  const { receipt: second } = await write(page.request, `/payments/${paymentId}/issued-receipts`, {});

  const search = async (typed: string) => {
    await page.getByRole("button", { name: "Search buyers, sales and payments" }).click();
    const dialog = page.getByRole("dialog", { name: "Search" });
    await dialog.getByRole("searchbox").fill(typed);
    return dialog;
  };
  // As it is read out: no dashes.
  let dialog = await search(second.number.replaceAll("-", ""));
  const found = dialog.getByRole("region", { name: "Receipts" }).getByRole("link");
  await expect(found).toContainText(second.number);
  await expect(found).toContainText(`${name} · ₦1,500,000 · Valid`);
  await found.click();
  await expect(page).toHaveURL(new RegExp(`/payments/${paymentId}/receipt`));
  await expect(page.getByRole("region", { name: `Receipt number ${second.number}` }).filter(visible)).toContainText("₦1,500,000");
  await expect(page.getByRole("region", { name: "Earlier receipts" }).filter(visible).getByText("₦2,000,000")).toHaveCount(0);

  // The one they still hold: it says so, and opens unfolded.
  dialog = await search(first.number);
  const old = dialog.getByRole("region", { name: "Receipts" }).getByRole("link");
  await expect(old).toContainText("No longer valid");
  await old.click();
  await expect(page.getByRole("region", { name: "Earlier receipts" }).filter(visible).getByText("₦2,000,000").first()).toBeInViewport();

  // One digit misheard.
  const wrong = `${first.number.slice(0, -1)}${(Number(first.number.slice(-1)) + 1) % 10}`;
  dialog = await search(wrong);
  await expect(dialog.getByText(`If ${wrong} is a receipt's number, one of its digits is wrong. Ask the buyer to read it again.`)).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Receipts" })).toHaveCount(0);
});
