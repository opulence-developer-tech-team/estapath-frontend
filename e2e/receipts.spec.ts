import fs from "fs";
import path from "path";
import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting, openMainAction } from "./helpers";

// Phase 5c on a phone (11-receipt-design.md §10): reading a receipt with
// Estapath AI (the fake provider in tests). From the buyer page in two
// taps; a pasted alert on the record form with the buyer suggested; a
// receipt in another currency; an unmatched receipt. A read never confirms
// a payment: each one waits to be verified. Every scenario makes its own
// QA buyer and sale (never a seeded one).

const BACKEND = process.env.BACKEND_PATH || "../estapath-backend";
// A made-up receipt screenshot (estapath-backend/tests/fixtures/receipts),
// with a different comment chunk each run so it is a new receipt.
const screenshot = () => {
  const png = fs.readFileSync(path.resolve(BACKEND, "tests/fixtures/receipts/transfer-ngn.png"));
  const text = Buffer.from(`QA-${crypto.randomBytes(6).toString("hex")}`);
  // A tEXt chunk before IEND (the CRC isn't checked by the image reader).
  const chunk = Buffer.concat([Buffer.alloc(4), Buffer.from("tEXt"), Buffer.from("Comment\0"), text, Buffer.alloc(4)]);
  chunk.writeUInt32BE(8 + text.length, 0);
  const iend = png.length - 12;
  return { name: "transfer.png", mimeType: "image/png", buffer: Buffer.concat([png.subarray(0, iend), chunk, png.subarray(iend)]) };
};
// A name of letters only, as a real sender's name would be.
const letters = () => Array.from(crypto.randomBytes(6), (byte) => String.fromCharCode(97 + (byte % 26))).join("");
const qaName = (first: string) => `QA ${first} ${letters().replace(/^./, (c) => c.toUpperCase())}`;
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = (page: Page, route: string, data: Record<string, unknown>) =>
  page.request.post(api(route), { headers: { "Idempotency-Key": crypto.randomUUID() }, data });

// Its own QA estate, so it never takes a seeded estate's plots that other
// tests count on: one ₦15,000,000 plot and a 12-month plan (30% down).
const qaEstate = async (page: Page) => {
  const name = `QA Receipt Gardens ${crypto.randomBytes(3).toString("hex")}`;
  const estate = await write(page, "/estates", { name });
  expect(estate.status()).toBe(201);
  const estateId = (await estate.json()).data.estate.id as string;
  const plan = await write(page, "/payment-plans", { estateId, name: "12 months", depositType: "percent", depositBasisPoints: 3_000, instalmentCount: 12, instalmentAmountRule: "equal_split" });
  expect(plan.status()).toBe(201);
  const unit = await write(page, "/units", { estateId, label: "R1", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 15_000_000 * 100 });
  expect(unit.status()).toBe(201);
  return name;
};

// A QA buyer with a sale on its own QA estate, 12 months (₦4,500,000 deposit due today).
const buyerWithSale = async (page: Page, name: string) => {
  const estateName = await qaEstate(page);
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const buyerPath = new URL(page.url()).pathname;
  await openMainAction(page, "Record a sale");
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: estateName });
  const unit = form.getByLabel("Unit", { exact: true });
  await expect(unit.locator("option")).not.toHaveCount(1);
  await unit.selectOption({ index: 1 });
  await form.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  return buyerPath;
};

test("from the buyer page in two taps: read a screenshot, record it; it waits to be verified", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const name = qaName("Receipt");
  const buyerPath = await buyerWithSale(page, name);
  await page.goto(buyerPath);

  // Tap 1: "Read a receipt" opens the picker; choosing reads it.
  const card = page.getByRole("region", { name: "Payment receipt" });
  await expect(card).toBeVisible();
  const button = card.getByText("Read a receipt", { exact: true });
  const box = await button.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(48);
  await card.getByLabel("Read a receipt").setInputFiles(screenshot());

  // The form, filled in for this buyer.
  await expect(page).toHaveURL(/\/payments\/new\?buyerId=[a-f0-9]{24}&read=[a-f0-9]{24}$/);
  const form = page.getByRole("form", { name: "Record a payment" });
  await expect(form.getByRole("status").filter({ hasText: "Read by Estapath AI" })).toBeVisible();
  await expect(form.getByLabel("Amount (NGN)")).toHaveValue("250000");
  await expect(form.getByLabel("Reference (optional)")).toHaveValue("000013251214101530000123456789");
  await expect(form.getByLabel("Sender's name (optional)")).toHaveValue("QA Receipt Sender");
  await expect(form.getByLabel("How it was paid")).toHaveValue("bank_transfer");
  await expect(form.getByText("Read by AI: check it").first()).toBeVisible();
  await expect(form.getByRole("img", { name: "The payment's receipt" })).toBeVisible();

  // Tap 2: record. Pending verification, never confirmed by the read.
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Payment of ₦250,000" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name })).toBeVisible();
  // On the buyer's only sale, though the read matched nothing but the
  // buyer: confirmed later, it pays that sale's schedule (walkthrough 67).
  await expect(page.getByRole("region", { name: "Details" }).locator('a[href^="/sales/"]')).toBeVisible();
});

test("a pasted alert on the record form: the buyer is suggested with reasons, recorded pending", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const name = qaName("Alert");
  await buyerWithSale(page, name);

  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  const reader = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await reader.getByRole("button", { name: "Paste a bank alert" }).click();
  const alert = reader.getByLabel("The bank alert");
  await expect(alert).toHaveAttribute("placeholder", /^e\.g\. /);
  await alert.fill(`Credit Alert! Acct: 0123456789\nAmt: NGN4,500,000.00 CR\nfrom ${name.toUpperCase()}\nRef: QA-ALERT-${Date.now()}\nDate: 01/12/2026`);
  await reader.getByRole("button", { name: "Read the alert" }).click();

  const result = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await expect(result.getByText("Account, card or ID numbers on it were removed and not kept.")).toBeVisible();
  const best = result.getByRole("radio", { name: new RegExp(name) });
  await expect(best).toBeChecked();
  // Other QA sales on the same plan may owe the same amount; this buyer's
  // name makes theirs the strong one.
  const choice = result.locator("label").filter({ hasText: name });
  await expect(choice.getByText("Strong match")).toBeVisible();
  await expect(choice.getByText("The amount is the next instalment (₦4,500,000")).toBeVisible();
  await expect(choice.getByText("The sender's name is the buyer's name.")).toBeVisible();
  // The line at the top follows the choice, never "No buyer chosen".
  await expect(form).not.toContainText("No buyer chosen");
  await expect(form.getByText(new RegExp(`^For ${name}`))).toBeVisible();
  await expect(form.getByLabel("Amount (NGN)")).toHaveValue("4500000");
  await expect(form.getByLabel("Date paid")).toHaveValue("2026-12-01");
  await expect(form).not.toContainText("0123456789");

  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Details" }).getByRole("link", { name })).toBeVisible();
});

test("a receipt in another currency is never filled in as naira; an unknown sender is recorded unmatched", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page);
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  const reader = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await reader.getByRole("button", { name: "Paste a bank alert" }).click();
  await reader.getByLabel("The bank alert").fill("Wire transfer received\nAmount: USD 1,500.00\nfrom QA DIASPORA BUYER\nRef: QAWIRE77812");
  await reader.getByRole("button", { name: "Read the alert" }).click();
  await expect(form.getByText("This receipt is in another currency.")).toBeVisible();
  await expect(form.getByLabel("Amount (NGN)")).toHaveValue("");

  await form.getByRole("button", { name: "Read another receipt" }).click();
  const again = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await again.getByRole("button", { name: "Paste a bank alert" }).click();
  const reference = `QA-UNMATCHED-${Date.now()}`;
  await again.getByLabel("The bank alert").fill(`Credit Alert\nAmt: NGN61,500.00\nfrom NOBODY QA-UNKNOWN\nRef: ${reference}`);
  await again.getByRole("button", { name: "Read the alert" }).click();
  await expect(form.getByText("No buyer matched. You can record it unmatched and match it later.")).toBeVisible();
  await expect(form.getByRole("radio", { name: "Leave unmatched" })).toBeChecked();
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  const paymentPath = new URL(page.url()).pathname;
  await page.goto("/payments?list=unmatched");
  await expect(page.getByRole("list", { name: "Unmatched" }).locator(`a[href="${paymentPath}"]`)).toBeVisible();
});
