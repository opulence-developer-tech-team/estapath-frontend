import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting, menuLabels, openMainAction } from "./helpers";
import { clickSignOut } from "./signOut";

// P4-S3 on a phone: recording a payment with its receipt, verifying it,
// the duplicate warning, correcting an outcome, matching an unmatched
// payment, reverse versus refund, the refund step after a cancellation,
// "as of" a past day, and who may do what. Every scenario makes its own QA
// buyer and sale (never a seeded one).

const card = (page: Page, title: string) => page.getByRole("region", { name: title });
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
// A tiny valid PNG (1×1) with random bytes after its end: unique each time.
const ONE_PIXEL = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a3a3d6f80000000049454e44ae426082",
  "hex"
);
const receipt = () => ({ name: "transfer.png", mimeType: "image/png", buffer: Buffer.concat([ONE_PIXEL, crypto.randomBytes(16)]) });

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// A QA buyer with a sale: Palm Grove, first unit, ₦15,000,000 on 12 months
// (₦4,500,000 deposit due today). Returns the sale page's path.
const buyerWithSale = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await openMainAction(page, "Record a sale");
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unit = form.getByLabel("Unit", { exact: true });
  await expect(unit.locator("option")).not.toHaveCount(1);
  await unit.selectOption({ index: 1 });
  await form.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  return new URL(page.url()).pathname;
};

const recordOnSale = async (page: Page, salePath: string, amount: string, file = receipt()) => {
  await page.goto(salePath);
  await card(page, "Payments").getByRole("link", { name: "Record a payment" }).click();
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Amount (NGN)").fill(amount);
  await form.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await form.getByLabel("Sender's name (optional)").fill("QA Sender");
  await form.getByLabel("Receipt (optional)").setInputFiles(file);
  await expect(form.getByText("Receipt added: transfer.png")).toBeVisible();
  return form;
};

test("record a payment with its receipt, confirm it, and see it on the sale", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const salePath = await buyerWithSale(page, `QA Pay Buyer ${Date.now()}`);
  await expect(card(page, "Payments")).toContainText("No payments yet.");

  const file = receipt();
  const form = await recordOnSale(page, salePath, "4500000", file);
  await expect(form.getByRole("img", { name: "The payment's receipt" })).toBeVisible();
  await form.getByRole("button", { name: "Save the payment" }).click();

  // The payment page: waiting, with its receipt and the decisions.
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  const paymentPath = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { level: 1, name: "Payment of ₦4,500,000" })).toBeVisible();
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  await expect(card(page, "Receipt").getByRole("img", { name: "The payment's receipt" })).toBeVisible();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  await expect(page.locator("header").getByText("Confirmed", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Where the money is" })).toContainText("₦4,500,000");

  // The sale: the deposit is paid; the payment is listed as confirmed.
  await page.goto(salePath);
  const figures = page.getByRole("region", { name: "Where it stands" });
  await expect(figures.getByText("Paid", { exact: true }).locator("..")).toContainText("₦4,500,000");
  const payments = card(page, "Payments");
  await expect(payments.getByRole("link", { name: "₦4,500,000" })).toBeVisible();
  await expect(payments.getByText("Confirmed", { exact: true })).toBeVisible();

  // The same receipt again: the upload warns and links the first payment.
  const again = await recordOnSale(page, salePath, "100000", file);
  await expect(again.getByRole("alert")).toContainText("already on another payment");
  await expect(again.getByRole("link", { name: "View that payment" })).toHaveAttribute("href", paymentPath);
  await again.getByRole("button", { name: "Save the payment" }).click();
  await expect(page.getByRole("region", { name: "Possible duplicates" })).toBeVisible();

  // Reject it (a reason is required), then correct the outcome.
  await page.getByRole("button", { name: "Reject" }).click();
  const rejectForm = page.getByRole("form", { name: "Reject" });
  await rejectForm.getByRole("button", { name: "Reject the payment" }).click();
  await expect(page.getByText("Please say why.")).toBeVisible();
  await rejectForm.getByLabel("Why is it rejected?").fill("Same money as the deposit");
  await rejectForm.getByRole("button", { name: "Reject the payment" }).click();
  await expect(page.locator("header").getByText("Rejected", { exact: true }).filter({ visible: true })).toBeVisible();
  await card(page, "Correct the outcome").getByRole("button", { name: "Change it to confirmed" }).click();
  const correct = page.getByRole("form", { name: "Correct the outcome" });
  await correct.getByLabel("Why is it being corrected?").fill("A second, separate transfer after all");
  await correct.getByRole("button", { name: "Save the correction" }).click();
  await expect(page.getByText("Outcome corrected.")).toBeVisible();
  await expect(page.locator("header").getByText("Confirmed", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(card(page, "History")).toContainText("Correction: Confirmed");
  await expect(card(page, "History")).toContainText("Reason: A second, separate transfer after all");
});

test("a file that isn't an image is refused", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Receipt (optional)").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("%PDF-1.7 not an image") });
  await expect(form.getByRole("alert")).toContainText("A receipt must be a photo or screenshot (JPEG, PNG or WebP).");
  await expect(form.getByText(/Receipt added/)).toHaveCount(0);
});

test("an unmatched payment is matched to a buyer and sale, then verified", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Match Buyer ${Date.now()}`;
  const salePath = await buyerWithSale(page, name);

  await page.goto("/payments");
  await page.getByRole("link", { name: "Record a payment" }).click();
  const form = page.getByRole("form", { name: "Record a payment" });
  await expect(form).toContainText("No buyer chosen");
  await form.getByLabel("Amount (NGN)").fill("250000");
  await form.getByLabel("How it was paid").selectOption({ label: "Cash" });
  await form.getByLabel("Reference (optional)").fill(`QA unmatched ${Date.now()}`);
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  const paymentPath = new URL(page.url()).pathname;

  // In the Unmatched tab, not in To verify.
  await page.goto("/payments?list=unmatched");
  await expect(page.getByRole("list", { name: "Unmatched" }).locator(`a[href="${paymentPath}"]`)).toBeVisible();

  await page.goto(paymentPath);
  await card(page, "Match to a buyer").getByRole("button", { name: "Match to a buyer" }).click();
  const match = page.getByRole("form", { name: "Match to a buyer" });
  await match.getByLabel("Find the buyer").fill(name);
  await match.getByRole("button", { name: `Choose ${name}` }).click();
  await expect(match.getByLabel("Sale")).not.toHaveValue("");
  await match.getByRole("button", { name: "Save the match" }).click();
  await expect(page.getByText("Payment matched.")).toBeVisible();
  await expect(card(page, "Details").getByRole("link", { name })).toBeVisible();

  // Now it waits in the queue, with Confirm beside it.
  await page.goto("/payments");
  const queue = page.getByRole("list", { name: "To verify" });
  const item = queue.getByRole("listitem").filter({ has: page.locator(`a[href="${paymentPath}"]`) });
  await item.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  await expect(queue.locator(`a[href="${paymentPath}"]`)).toHaveCount(0);
  await page.goto(salePath);
  await expect(card(page, "Payments").getByText("Confirmed", { exact: true })).toBeVisible();
});

test("reverse and refund are separate; a cancelled sale offers the refund step", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page, SEEDED.owner);
  const salePath = await buyerWithSale(page, `QA Refund Buyer ${Date.now()}`);
  const form = await recordOnSale(page, salePath, "5000000");
  await form.getByRole("button", { name: "Save the payment" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  const paymentPath = new URL(page.url()).pathname;

  // Reverse: the money never came. Part of it, with a reason.
  await page.getByRole("link", { name: "Reverse: the money never came" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Reverse the payment" })).toBeVisible();
  await expect(page.getByText("a bounced transfer or cheque")).toBeVisible();
  const reverse = page.getByRole("form", { name: "Reverse the payment" });
  await reverse.getByLabel("Amount to reverse (NGN)").fill("1000000");
  await reverse.getByRole("button", { name: "Reverse the payment" }).click();
  await expect(reverse.getByRole("alert")).toContainText("Please say why.");
  await reverse.getByLabel("Why is it being reversed?").fill("Part of the transfer bounced");
  await reverse.getByRole("button", { name: "Reverse the payment" }).click();
  await expect(page).toHaveURL(new RegExp(`${paymentPath}$`));
  await expect(page.locator("header").getByText("Partly reversed").filter({ visible: true })).toBeVisible();

  // Cancel the sale: the refund step is offered on the sale page.
  await page.goto(salePath);
  await page.getByRole("link", { name: "Cancel the sale" }).click();
  const cancel = page.getByRole("form", { name: "Cancel the sale" });
  await cancel.getByLabel("Why is the sale cancelled?").fill("Buyer withdrew");
  await cancel.getByRole("button", { name: "Cancel the sale" }).click();
  await expect(page.locator("header").getByText("Cancelled", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("₦4,000,000 paid on this sale can be refunded.")).toBeVisible();
  await page.getByRole("link", { name: "Refund money" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Refund money from this sale" })).toBeVisible();
  await page.getByRole("link", { name: "Refund from this payment" }).click();

  // Refund: money paid back. From instalments (nothing in credit), with payout details.
  await expect(page.getByText("For money that did arrive")).toBeVisible();
  const refund = page.getByRole("form", { name: "Refund money" });
  await expect(refund.getByLabel("Also take it from instalments already paid")).toBeChecked();
  await expect(refund.getByLabel("Amount to refund (NGN)")).toHaveValue("4000000");
  await refund.getByLabel("Why is it being refunded?").fill("Sale cancelled");
  await refund.getByRole("button", { name: "Record the refund" }).click();
  await expect(refund.getByRole("alert")).toContainText("Please enter the payout reference.");
  await refund.getByLabel("Payout reference").fill(`QA-PAYOUT-${Date.now()}`);
  await refund.getByRole("button", { name: "Record the refund" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Refund money from this sale" })).toBeVisible();
  await expect(page.getByText("No confirmed payment on this sale has money left to refund.")).toBeVisible();
  await page.goto(paymentPath);
  await expect(card(page, "History")).toContainText("Refunded ₦4,000,000");
  await expect(card(page, "History")).toContainText("Reversed ₦1,000,000");
});

test("an Owner/Admin moves money between two instalments with a reason (Q28)", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Move Buyer ${Date.now()}`;
  const salePath = await buyerWithSale(page, name);
  const buyerPath = new URL((await page.getByRole("link", { name: new RegExp(name) }).first().getAttribute("href"))!, page.url()).pathname;
  // Nothing paid yet: the action isn't offered.
  await expect(page.getByRole("link", { name: "Move money between instalments" })).toHaveCount(0);

  // ₦4,500,000 confirmed: the deposit is paid in full.
  const form = await recordOnSale(page, salePath, "4500000");
  await form.getByRole("button", { name: "Save the payment" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  await page.goto(salePath);
  await page.getByRole("link", { name: "Move money between instalments" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Move money between instalments" })).toBeVisible();
  const move = page.getByRole("form", { name: "Move money between instalments" });
  await move.getByLabel("Move money from").selectOption({ label: "Deposit · ₦4,500,000 paid" });
  await move.getByLabel("Move it to").selectOption({ label: "Instalment 1 · ₦875,000 owed" });

  // A reason is required; more than instalment 1 owes is refused.
  await move.getByLabel("Amount to move (NGN)").fill("500000");
  await move.getByRole("button", { name: "Move the money" }).click();
  await expect(move.getByRole("alert")).toContainText("Please say why");
  await move.getByLabel("Why is the money being moved?").fill("Buyer asked for it to count towards January");
  await move.getByLabel("Amount to move (NGN)").fill("900000");
  await move.getByRole("button", { name: "Move the money" }).click();
  await expect(move.getByRole("alert")).toContainText("That is more than the second instalment still owes.");

  // ₦500,000: deposit ₦4,000,000 of ₦4,500,000; instalment 1 ₦500,000 of ₦875,000.
  await move.getByLabel("Amount to move (NGN)").fill("500000");
  await move.getByRole("button", { name: "Move the money" }).click();
  await expect(page).toHaveURL(new RegExp(`${salePath}$`));
  const schedule = page.getByRole("list", { name: "Schedule" });
  await expect(schedule.getByRole("listitem").first()).toContainText("₦4,000,000 of ₦4,500,000 paid");
  await expect(schedule.getByRole("listitem").nth(1)).toContainText("₦500,000 of ₦875,000 paid");
  const figures = page.getByRole("region", { name: "Where it stands" });
  await expect(figures.getByText("Paid", { exact: true }).locator("..")).toContainText("₦4,500,000");

  // The buyer's timeline records it with the reason.
  await page.goto(buyerPath);
  await expect(card(page, "Timeline")).toContainText("₦500,000 moved from deposit to instalment 1");
  await expect(card(page, "Timeline")).toContainText("Buyer asked for it to count towards January");
});

test("as of a past day, as recorded and as corrected", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const salePath = await buyerWithSale(page, `QA AsOf Buyer ${Date.now()}`);
  const form = await recordOnSale(page, salePath, "4500000");
  await form.getByRole("button", { name: "Save the payment" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  await page.goto(salePath);
  const asOf = card(page, "Where it stood on a day");
  const today = await asOf.getByLabel("Day", { exact: true }).getAttribute("max");
  await asOf.getByLabel("Day", { exact: true }).fill(today!);
  await asOf.getByRole("button", { name: "Show" }).click();
  await expect(asOf.getByRole("region", { name: /As corrected since/ })).toContainText("₦4,500,000");
  await asOf.getByLabel("View").selectOption({ label: "As recorded then" });
  await asOf.getByRole("button", { name: "Show" }).click();
  await expect(asOf.getByRole("region", { name: /As recorded then/ })).toBeVisible();
  await asOf.getByRole("button", { name: "Back to today" }).click();
  await expect(asOf.getByRole("region")).toHaveCount(0);
});

test("who may do what: a rep who records payments, a rep who doesn't, and the Q22 setting", async ({ page }) => {
  // rep1 may record payments: Payments is in the menu, with Unmatched only.
  await signedIn(page, SEEDED.rep);
  expect(await menuLabels(page)).toContain("Payments");
  await page.goto("/payments");
  await expect(page.getByRole("heading", { level: 1, name: "Payments" })).toBeVisible();
  // The visible one: React keeps a streamed copy hidden for a moment (doc 10 §8).
  await expect(page.getByText("Money that came in without a buyer").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "To verify" })).toHaveCount(0);
  await clickSignOut(page);

  // rep2 may not: no menu entry, and the page says so.
  await signedIn(page, "rep2@example.com");
  await expect(page.getByRole("link", { name: "Payments", exact: true })).toHaveCount(0);
  await page.goto("/payments");
  // The visible one: React keeps a streamed copy hidden for a moment (doc 10 §8).
  await expect(page.getByText("Your role doesn't include payments.").filter({ visible: true })).toBeVisible();
  await page.goto("/payments/new");
  await expect(page.getByText("Your role doesn't include payments.")).toBeVisible();
  await clickSignOut(page);

  // The Owner/Admin turns Q22 on and off again.
  await signedIn(page, SEEDED.owner);
  await page.goto("/settings/organization");
  const setting = page.getByRole("form", { name: "Verifying payments" });
  const box = setting.getByLabel("Require a different person to verify");
  await expect(box).not.toBeChecked();
  await box.check();
  await setting.getByRole("button", { name: "Save this setting" }).click();
  // UI-M: the save is confirmed in a snackbar.
  await expect(page.getByTestId("snackbar").getByText("Saved.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("form", { name: "Verifying payments" }).getByLabel("Require a different person to verify")).toBeChecked();
  await page.getByRole("form", { name: "Verifying payments" }).getByLabel("Require a different person to verify").uncheck();
  await page.getByRole("form", { name: "Verifying payments" }).getByRole("button", { name: "Save this setting" }).click();
  await expect(page.getByTestId("snackbar").getByText("Saved.")).toBeVisible();
  await expect(page.getByRole("form", { name: "Verifying payments" }).getByLabel("Require a different person to verify")).not.toBeChecked();
});

test("another organisation's payment address shows nothing", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Amount (NGN)").fill("1000");
  await form.getByLabel("How it was paid").selectOption({ label: "Cash" });
  await form.getByLabel("Reference (optional)").fill(`QA isolation ${Date.now()}`);
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  const paymentPath = new URL(page.url()).pathname;
  await clickSignOut(page);

  await signedIn(page, "owner2@example.com");
  await page.goto(paymentPath);
  await expect(page.getByText("Payment not found.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Payment of/ })).toHaveCount(0);
});

test("money held on a buyer with no sale shows on the buyer page, linked, with Record a sale for the Owner/Admin only", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Held Buyer ${Date.now()}`;
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByLabel("Assign to").selectOption({ label: "Tunde Bello" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const buyerPath = new URL(page.url()).pathname;
  await expect(card(page, "Sales")).not.toContainText("held for this buyer");

  // ₦1,000,000 with no buyer, matched to this buyer with no sale, confirmed.
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Amount (NGN)").fill("1000000");
  await form.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  const paymentPath = new URL(page.url()).pathname;
  await card(page, "Match to a buyer").getByRole("button", { name: "Match to a buyer" }).click();
  const match = page.getByRole("form", { name: "Match to a buyer" });
  await match.getByLabel("Find the buyer").fill(name);
  await match.getByRole("button", { name: `Choose ${name}` }).click();
  await match.getByLabel("Sale").selectOption({ label: "No sale: hold it on the buyer" });
  await match.getByRole("button", { name: "Save the match" }).click();
  await expect(page.getByText("Payment matched.")).toBeVisible();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Payment confirmed.")).toBeVisible();

  // The buyer page: the held money, a link to its payment, and Record a sale offering to apply it.
  await page.goto(buyerPath);
  const held = card(page, "Sales").getByRole("region", { name: "₦1,000,000 held for this buyer, not yet on a sale" });
  await expect(held).toBeVisible();
  await expect(held.getByRole("link", { name: /^₦1,000,000 from the payment of / })).toHaveAttribute("href", paymentPath);
  await held.getByRole("link", { name: "Record a sale with this money" }).click();
  const sale = page.getByRole("form", { name: "Record a sale" });
  await sale.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unit = sale.getByLabel("Unit", { exact: true });
  await expect(unit.locator("option")).not.toHaveCount(1);
  await unit.selectOption({ index: 1 });
  await sale.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await sale.getByRole("button", { name: "Show the schedule" }).click();
  await expect(sale.getByRole("checkbox", { name: /^Apply ₦1,000,000 unapplied money to this sale/ })).toBeChecked();

  // Tunde (the buyer's rep): sees the money and its payment, but not the action.
  const repContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const rep = await repContext.newPage();
  await signIn(rep, SEEDED.rep);
  await expect(rep.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await rep.goto(buyerPath);
  const repHeld = card(rep, "Sales").getByRole("region", { name: "₦1,000,000 held for this buyer, not yet on a sale" });
  await expect(repHeld).toBeVisible();
  await expect(repHeld.getByText("An Owner/Admin can put it on a sale.")).toBeVisible();
  await expect(repHeld.getByRole("link", { name: "Record a sale with this money" })).toHaveCount(0);
  await repContext.close();
});

// Part B (11 December) bug: saving while the receipt was still uploading
// saved the payment without it, and nobody was told. Now the form says the
// receipt is still on its way and saves only once it is there.
test("a payment saved while its receipt uploads waits for the receipt", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const salePath = await buyerWithSale(page, `QA Slow Receipt ${Date.now()}`);
  await page.goto(salePath);
  await card(page, "Payments").getByRole("link", { name: "Record a payment" }).click();
  const form = page.getByRole("form", { name: "Record a payment" });
  // A slow connection: the receipt takes four seconds to arrive.
  await page.route("**/api/v1/files/receipts**", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.continue();
  });
  await form.getByLabel("Receipt (optional)").setInputFiles(receipt());
  await form.getByLabel("Amount (NGN)").fill("4500000");
  await form.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(form.getByText("The receipt is still uploading. Save again once it shows as added.")).toBeVisible();
  await expect(page).not.toHaveURL(/\/payments\/[a-f0-9]{24}$/);

  await expect(form.getByText("Receipt added: transfer.png")).toBeVisible({ timeout: 20_000 });
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(card(page, "Receipt").getByRole("img", { name: "The payment's receipt" })).toBeVisible();
});

// The owner, 27 December 2026: a payment moved to a rep's buyer doesn't name
// the buyer it came from, nor say why it moved.
test("a payment's history doesn't tell a rep whose it was before", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  const api = async (method: string, path: string, data?: unknown) => {
    const res = await page.request.fetch(`${E2E.apiUrl}/api/v1${path}`, { method, data, headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() } });
    expect(res.ok(), await res.text()).toBeTruthy();
    return (await res.json()).data;
  };
  const rep = ((await api("GET", "/users")).users as { id: string; email: string }[]).find((user) => user.email === SEEDED.rep)!;
  const buyer = async (name: string, assignedUserId?: string) => (await api("POST", "/buyers", { name, phone: localPhone(), source: "referral", assignedUserId })).buyer.id as string;
  const before = `QA Earlier ${Date.now()}`;
  const from = await buyer(before);
  const to = await buyer(`QA Later ${Date.now()}`, rep.id);
  const { payment } = await api("POST", "/payments", { buyerId: from, amountMinor: 12_345_00, paidAt: new Date().toISOString().slice(0, 10), method: "bank_transfer" });
  await api("POST", `/payments/${payment.id}/match`, { buyerId: to, supersedesEventId: payment.currentMatchEventId, reason: `${before} asked us to move it` });

  await page.goto(`/payments/${payment.id}`);
  await expect(card(page, "History")).toContainText(`Matched to ${before}`);
  const theirs = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signedIn(theirs, SEEDED.rep);
  await theirs.goto(`/payments/${payment.id}`);
  await expect(card(theirs, "History")).toContainText("Matched to another buyer");
  await expect(theirs.getByText(before)).toHaveCount(0);
  await theirs.context().close();
});
