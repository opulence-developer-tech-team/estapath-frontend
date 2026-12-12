import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, Locator, Page, Request, test } from "@playwright/test";
import { alert, apiAs, auditScreen, isPhone, navTo, newPerson, openMainAction, Person, resetResults, runId, Scenario, seedPassword, SEEDED, greeting } from "./support";
import { WALKTHROUGH } from "./walkthrough.config";
import { fieldPlaceholders, textUnderFab } from "../design/checks";

// Phase 4 walkthrough: sales, instalments and payments, as the Owner/Admin,
// two sales reps and another company. Runs after phase-3.spec.ts on the same
// stack; numbering carries on from it.
//
// The money rule: every scenario makes its own QA buyer, sale and payments,
// on its own QA estate ("QA Money …", removed by the walkthrough reset). The
// seeded sales and payments (SEED-…, spec §11) are only read, never
// recorded on, confirmed, rejected, reversed, refunded, matched or changed.
//
// The QA estate's units cost ₦10,000,000; its plan "QA 4 months" is a
// ₦2,000,000 deposit due on the sale date, then 4 × ₦2,000,000 monthly from
// the first due date. Every figure below is worked out by hand from that.
test.describe.configure({ mode: "serial" });

const ID = runId();
const PHASE = 4;
const NAIRA = 100;
const PRICE = 10_000_000;
const PLAN = "QA 4 months";
const SCRIPT = "<img src=x onerror=alert(1)>";
const REP1 = { email: SEEDED.rep, firstName: "Tunde", name: "Tunde Bello" };
const REP2 = { email: SEEDED.rep2, firstName: "Ngozi", name: "Ngozi Eze" };

// Shared by the scenarios of one project (phone or desktop).
const state: { estate?: string; estateId?: string; units: string[]; journeySale?: string; casePayment?: string; caseSale?: string; receiptPayment?: string; receiptId?: string; refundable?: string } = { units: [] };

// ── Dates (Africa/Lagos calendar days, as the app counts them) ───────────────

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const utc = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return { year, month, day };
};
const addDays = (date: string, days: number) => {
  const { year, month, day } = utc(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};
// The schedule's month arithmetic: the same day, clamped to the month's end.
const addMonths = (date: string, months: number) => {
  const { year, month, day } = utc(date);
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(day, last))).toISOString().slice(0, 10);
};
// The plan's instalment due dates (not the deposit).
const instalmentDues = (firstDue: string, count = 4) => Array.from({ length: count }, (_, k) => addMonths(firstDue, k));
const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;

// A Nigerian mobile number no other step uses.
let phoneCounter = Date.now() % 8_000_000;
const nextPhone = () => `0809${String(1_000_000 + (++phoneCounter % 8_999_999)).padStart(7, "0")}`;

// A tiny valid PNG with random bytes after its end: a unique receipt each time.
const ONE_PIXEL = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a3a3d6f80000000049454e44ae426082",
  "hex"
);
const receiptFile = () => ({ name: "transfer.png", mimeType: "image/png", buffer: Buffer.concat([ONE_PIXEL, crypto.randomBytes(16)]) });

// ── Screen helpers (what a user does) ───────────────────────────────────────

const field = (scope: Page | Locator, label: string) => scope.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const link = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("link", { name }).filter({ visible: true }).first();
const region = (page: Page | Locator, name: string | RegExp) => page.getByRole("region", { name }).filter({ visible: true }).first();
const form = (page: Page, name: string) => page.getByRole("form", { name }).filter({ visible: true }).first();
const heading1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).filter({ visible: true }).first();
const headerText = (page: Page, text: string) => page.locator("header").getByText(text, { exact: true }).filter({ visible: true }).first();
const messageWith = (page: Page | Locator, text: string | RegExp) => page.getByRole("alert").filter({ hasText: text }).filter({ visible: true }).first();
const statusWith = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text }).filter({ visible: true }).first();

// Waits until the page has stopped scrolling (the same position twice, 200 ms apart).
const settledScroll = async (page: Page) => {
  let last = -1;
  await expect
    .poll(async () => {
      const y = await page.evaluate(() => window.scrollY);
      const still = y === last;
      last = y;
      return still;
    }, { intervals: [200] })
    .toBe(true);
};

const signInAs = async (person: Person, email: string, firstName: string) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(seedPassword());
  await button(page, "Sign in").click();
  // If sign-in doesn't go through, say what the form said (11 December: once
  // it stayed on the page with nothing recorded).
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 }).catch(async (error: Error) => {
    const said = await alert(page).innerText({ timeout: 1_000 }).catch(() => "no message");
    throw new Error(`Still on sign-in (${said}): ${error.message.split("\n")[0]}`);
  });
  await expect(heading1(page, greeting(firstName))).toBeVisible();
};

const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await expect(heading1(page, "Add a buyer")).toBeVisible();
  await field(page, "Full name").fill(name);
  await field(page, "Phone number").fill(nextPhone());
  await field(page, "Where did they come from?").selectOption({ label: "Referral" });
  await button(page, "Add buyer").click();
  await expect(heading1(page, name)).toBeVisible();
  return new URL(page.url()).pathname;
};

const openBuyer = async (page: Page, name: string) => {
  await navTo(page, "Buyers");
  await field(page, "Search by name or phone number").fill(name);
  const rows = page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).first();
  await rows.getByRole("link").filter({ hasText: name }).first().click();
  await expect(heading1(page, name)).toBeVisible();
};

const moveStage = async (page: Page, to: string) => {
  const stage = region(page, "Stage");
  await field(stage, "Move to").selectOption({ label: to });
  await button(stage, "Move").click();
  await expect(headerText(page, to)).toBeVisible();
  // The header moves at once (Part B); the snackbar comes when it's saved.
  await expect(page.getByText(`Moved to ${to}.`).first()).toBeVisible({ timeout: 30_000 });
};

// Record a sale from the buyer's page on the QA estate. Returns its path.
const recordSale = async (page: Page, unit: string, saleDate = today(), firstDue = addMonths(today(), 1), check?: (sale: Locator) => Promise<void>, estate = state.estate!) => {
  await openMainAction(page, "Record a sale");
  const sale = form(page, "Record a sale");
  await field(sale, "Estate").selectOption({ label: estate });
  await field(sale, "Unit").selectOption({ label: `${unit} · ${naira(PRICE)}` });
  await field(sale, "How they pay").selectOption({ label: `Plan: ${PLAN}` });
  await field(sale, "Sale date").fill(saleDate);
  await field(sale, "First instalment due").fill(firstDue);
  await button(sale, "Show the schedule").click();
  await expect(region(sale, "The schedule").getByRole("listitem")).toHaveCount(6);
  if (check) await check(sale);
  await button(sale, "Save the sale").click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  await expect(heading1(page, `Unit ${unit}`)).toBeVisible();
  return new URL(page.url()).pathname;
};

// A QA buyer with a sale on the next QA unit.
const buyerWithSale = async (page: Page, name: string, saleDate?: string, firstDue?: string) => {
  const buyerPath = await addBuyer(page, name);
  const salePath = await recordSale(page, state.units.shift()!, saleDate, firstDue);
  return { buyerPath, salePath };
};

interface IRecordOptions {
  paidOn?: string;
  reference?: string;
  sender?: string;
  receipt?: ReturnType<typeof receiptFile>;
}

const fillPayment = async (page: Page, amount: number, options: IRecordOptions = {}) => {
  const payment = form(page, "Record a payment");
  await field(payment, "Amount (NGN)").fill(String(amount));
  if (options.paidOn) await field(payment, "Date paid").fill(options.paidOn);
  await field(payment, "How it was paid").selectOption({ label: "Bank transfer" });
  await field(payment, "Reference (optional)").fill(options.reference ?? `QA ${ID} ${crypto.randomBytes(3).toString("hex")}`);
  await field(payment, "Sender's name (optional)").fill(options.sender ?? "QA Sender");
  if (options.receipt) {
    await field(payment, "Receipt (optional)").setInputFiles(options.receipt);
    await expect(payment.getByText(`Receipt added: ${options.receipt.name}`)).toBeVisible();
  }
  return payment;
};

// Record a payment from the sale page. Returns the payment's path.
const recordOnSale = async (page: Page, salePath: string, amount: number, options: IRecordOptions = {}) => {
  await page.goto(salePath);
  await link(region(page, "Payments"), "Record a payment").click();
  const payment = await fillPayment(page, amount, options);
  await button(payment, "Save the payment").click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(headerText(page, "Waiting to be verified")).toBeVisible();
  return new URL(page.url()).pathname;
};

const confirmHere = async (page: Page) => {
  await button(page, "Confirm").click();
  await expect(statusWith(page, "Payment confirmed.")).toBeVisible();
  await expect(headerText(page, "Confirmed")).toBeVisible();
};

const rejectHere = async (page: Page, reason: string) => {
  await button(page, "Reject").click();
  const reject = form(page, "Reject");
  await field(reject, "Why is it rejected?").fill(reason);
  await button(reject, "Reject the payment").click();
  await expect(headerText(page, "Rejected")).toBeVisible();
};

const correctToConfirmed = async (page: Page, reason: string) => {
  await button(region(page, "Correct the outcome"), "Change it to confirmed").click();
  const correct = form(page, "Correct the outcome");
  await field(correct, "Why is it being corrected?").fill(reason);
  await button(correct, "Save the correction").click();
  await expect(statusWith(page, "Outcome corrected.")).toBeVisible();
  await expect(headerText(page, "Confirmed")).toBeVisible();
};

// The sale page's figures, each checked against the hand-calculated value.
const figure = (page: Page, label: string) => region(page, "Where it stands").getByText(label, { exact: true }).locator("..");
const expectFigures = async (page: Page, salePath: string, status: string, figures: Record<string, number>) => {
  if (new URL(page.url()).pathname !== salePath) await page.goto(salePath);
  await expect(headerText(page, status)).toBeVisible();
  for (const [label, amount] of Object.entries(figures)) await expect(figure(page, label), label).toContainText(naira(amount));
  return [status, ...Object.entries(figures).map(([label, amount]) => `${label} ${naira(amount)}`)].join(", ");
};

// The "as of" view: a day and a view, then its four figures.
const asOf = async (page: Page, salePath: string, day: string, view: "As corrected since" | "As recorded then", expected: { Paid: number; Balance: number; Overdue: number }) => {
  if (new URL(page.url()).pathname !== salePath) await page.goto(salePath);
  const card = region(page, "Where it stood on a day");
  await field(card, "Day").fill(day);
  await field(card, "View").selectOption({ label: view });
  await button(card, "Show").click();
  const result = region(card, new RegExp(view));
  await expect(result).toBeVisible();
  for (const [label, amount] of Object.entries(expected)) {
    await expect(result.locator("dl").getByText(label, { exact: true }).locator(".."), `${day} ${view} ${label}`).toContainText(naira(amount));
  }
  return `${day}, ${view.toLowerCase()}: paid ${naira(expected.Paid)}, balance ${naira(expected.Balance)}, overdue ${naira(expected.Overdue)}`;
};

const idOf = (path: string) => path.split("/").filter(Boolean)[1];

// What a later step needs from an earlier one. If that step failed, this
// step fails at once instead of acting on another record.
const NEEDED: Record<string, string> = {
  journeySale: "the journey's sale (scenario 34)",
  casePayment: "case C's payment (scenario 35)",
  caseSale: "case A's sale (scenario 35)",
  receiptPayment: "the receipt payment (scenario 38)",
  receiptId: "the receipt (scenario 38)",
  refundable: "case A's first payment (scenario 35)",
};
const need = <T,>(value: T | undefined, key: keyof typeof NEEDED): T => {
  if (value === undefined || value === "") throw new Error(`Not run: it needs ${NEEDED[key]}, and that step failed.`);
  return value;
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 34. From Enquiry to Fully paid (spec §13; Q32) ──────────────────────────

test("34. Enquiry to Fully paid", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "34", "A buyer from Enquiry to Fully paid: stages by hand, then the sale and payments move them", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA Journey ${testInfo.project.name} ${ID}`;

  await s.step("Sign in as the Demo Estates owner", "Dashboard greets Adaeze", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step(
    "Set up this run's QA estate: 10 plots at ₦10,000,000 and the plan QA 4 months (as Phase 2 does through the screens)",
    "The estate, its units and its plan exist",
    async () => {
      const api = apiAs(owner);
      state.estate = `QA Money ${testInfo.project.name} ${ID}`;
      const estate = await api.write("post", "/estates", { name: state.estate, location: { region: "Lagos", city: "Epe" }, description: "Walkthrough money scenarios." });
      expect(estate.status()).toBe(201);
      state.estateId = (await estate.json()).data.estate.id;
      state.units = [];
      for (let n = 1; n <= 10; n++) {
        const unit = await api.write("post", "/units", { estateId: state.estateId, label: `M-${n}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: PRICE * NAIRA });
        expect(unit.status()).toBe(201);
        state.units.push(`M-${n}`);
      }
      const plan = await api.write("post", "/payment-plans", {
        estateId: state.estateId,
        name: PLAN,
        depositType: "fixed",
        depositMinor: 2_000_000 * NAIRA,
        instalmentCount: 4,
        instalmentAmountRule: "equal_split",
        frequency: "monthly",
      });
      expect(plan.status()).toBe(201);
      return `${state.estate}: M-1 to M-10, plan ${PLAN}.`;
    },
    { critical: true }
  );
  await s.step("Add the buyer", "Enquiry", async () => {
    await addBuyer(page, name);
    await expect(headerText(page, "Enquiry")).toBeVisible();
  }, { critical: true });
  await s.step("Move by hand: Contacted, Qualified, Negotiation", "Each stage in the header; Purchased and later are not offered (Q32)", async () => {
    for (const stage of ["Contacted", "Qualified", "Negotiation"]) await moveStage(page, stage);
    const moveTo = field(region(page, "Stage"), "Move to");
    for (const saleStage of ["Purchased", "Paying instalments", "Fully paid"]) await expect(moveTo.locator("option", { hasText: saleStage })).toHaveCount(0);
  });
  await s.step("Record the sale: the schedule first, then save", "Deposit ₦2,000,000 and 4 × ₦2,000,000, total ₦10,000,000; the buyer is Purchased", async () => {
    state.journeySale = await recordSale(page, state.units.shift()!, today(), addMonths(today(), 1), async (sale) => {
      const rows = region(sale, "The schedule").getByRole("listitem");
      await expect(rows.first()).toContainText("₦2,000,000");
      await expect(rows.last()).toContainText(naira(PRICE));
    });
    await expectFigures(page, state.journeySale, "On track", { Paid: 0, Balance: PRICE });
    await openBuyer(page, name);
    await expect(headerText(page, "Purchased")).toBeVisible();
  }, { critical: true });
  await s.shot(page, "purchased");
  await s.step("Record and confirm the deposit, ₦2,000,000", "Paid ₦2,000,000, balance ₦8,000,000; the buyer is Paying instalments", async () => {
    await confirmHere(await recordOnSale(page, need(state.journeySale, "journeySale"), 2_000_000).then(() => page));
    const figures = await expectFigures(page, need(state.journeySale, "journeySale"), "On track", { Paid: 2_000_000, Balance: 8_000_000 });
    await openBuyer(page, name);
    await expect(headerText(page, "Paying instalments")).toBeVisible();
    return figures;
  });
  await s.step("Record and confirm the rest, ₦8,000,000", "Paid ₦10,000,000, balance ₦0, Fully paid; the buyer is Fully paid", async () => {
    await recordOnSale(page, need(state.journeySale, "journeySale"), 8_000_000);
    await confirmHere(page);
    const figures = await expectFigures(page, need(state.journeySale, "journeySale"), "Fully paid", { Paid: PRICE, Balance: 0 });
    await openBuyer(page, name);
    await expect(headerText(page, "Fully paid")).toBeVisible();
    await expect(region(page, "Timeline").getByText(/Fully paid/).first()).toBeVisible();
    return figures;
  });
  await s.shot(page, "fully-paid");
  await owner.context.close();
});

// ── 35. Every money case, figures checked by hand ───────────────────────────

test("35. Money cases", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "35", "Every money case through the screens, each figure checked against a hand calculation", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;

  await s.step("Sign in as the owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });

  // A. Part payment, then an overpayment that leaves credit; the credit refunded.
  let salePath = "";
  let overpaid = "";
  await s.step("A. Part payment: ₦1,500,000 confirmed", "Paid ₦1,500,000, balance ₦8,500,000; the deposit part paid", async () => {
    ({ salePath } = await buyerWithSale(page, `QA Case A ${P} ${ID}`));
    state.caseSale = salePath;
    await recordOnSale(page, salePath, 1_500_000);
    await confirmHere(page);
    // Confirmed, with money on instalments: the refund form opens for it (42).
    state.refundable = new URL(page.url()).pathname;
    const figures = await expectFigures(page, salePath, "On track", { Paid: 1_500_000, Balance: 8_500_000 });
    await expect(region(page, "Schedule").getByRole("listitem").first()).toContainText("Part paid");
    return figures;
  });
  await s.step("A. Overpayment: ₦9,000,000 confirmed", "Paid ₦10,000,000, balance ₦0, credit ₦500,000, Fully paid", async () => {
    overpaid = await recordOnSale(page, salePath, 9_000_000);
    await confirmHere(page);
    return expectFigures(page, salePath, "Fully paid", { Paid: PRICE, Balance: 0, Credit: 500_000 });
  });
  await s.step("A. Refund the ₦500,000 credit (from credit only)", "The refund is recorded with its payout; the sale has no credit left and is still fully paid", async () => {
    await page.goto(overpaid);
    await link(page, "Refund: pay money back").click();
    await expect(page.getByText("₦500,000 can be refunded from credit and money held on the buyer.")).toBeVisible();
    const refund = form(page, "Refund money");
    await field(refund, "Amount to refund (NGN)").fill("500000");
    await field(refund, "Payout reference").fill(`QA-PAYOUT-${ID}`);
    await field(refund, "Why is it being refunded?").fill("Paid too much");
    await button(refund, "Record the refund").click();
    await expect(region(page, "History")).toContainText("Refunded ₦500,000");
    await expect(headerText(page, "Partly refunded")).toBeVisible();
    const figures = await expectFigures(page, salePath, "Fully paid", { Paid: PRICE, Balance: 0 });
    await expect(figure(page, "Credit")).toHaveCount(0);
    return figures;
  });
  await s.shot(page, "case-a");

  // B. A reversal: the money never came.
  await s.step("B. ₦2,000,000 confirmed, then reversed in full", "Payment Reversed; the sale owes it again: paid ₦0, balance ₦10,000,000", async () => {
    const { salePath: path } = await buyerWithSale(page, `QA Case B ${P} ${ID}`);
    await recordOnSale(page, path, 2_000_000);
    await confirmHere(page);
    await expectFigures(page, path, "On track", { Paid: 2_000_000, Balance: 8_000_000 });
    await page.goBack();
    await link(page, "Reverse: the money never came").click();
    const reverse = form(page, "Reverse the payment");
    await field(reverse, "Amount to reverse (NGN)").fill("2000000");
    await field(reverse, "Why is it being reversed?").fill("The transfer bounced");
    await button(reverse, "Reverse the payment").click();
    await expect(headerText(page, "Reversed")).toBeVisible();
    return expectFigures(page, path, "On track", { Paid: 0, Balance: PRICE });
  });

  // C. Rejected, corrected to confirmed; then the sale cancelled and refunded from instalments.
  await s.step("C. ₦2,000,000 rejected with a reason", "Rejected; the sale is unchanged: paid ₦0", async () => {
    salePath = "";
    const { salePath: path } = await buyerWithSale(page, `QA Case C ${P} ${ID}`);
    salePath = path;
    await recordOnSale(page, path, 2_000_000);
    await rejectHere(page, "Not in the bank statement");
    state.casePayment = new URL(page.url()).pathname;
    return expectFigures(page, path, "On track", { Paid: 0, Balance: PRICE });
  });
  await s.step("C. Corrected to confirmed with a reason", "Confirmed; both decisions in the history; paid ₦2,000,000, balance ₦8,000,000", async () => {
    await page.goto(need(state.casePayment, "casePayment"));
    need(salePath, "casePayment");
    await correctToConfirmed(page, "Found in the next statement");
    await expect(region(page, "History")).toContainText("Correction: Confirmed");
    await expect(region(page, "History")).toContainText("Reason: Not in the bank statement");
    return expectFigures(page, salePath, "On track", { Paid: 2_000_000, Balance: 8_000_000 });
  });
  await s.step("C. Cancel the sale, then refund the ₦2,000,000 from instalments", "Cancelled; the refund step offers ₦2,000,000; afterwards nothing is left to refund", async () => {
    await page.goto(need(salePath, "casePayment"));
    await link(page, "Cancel the sale").click();
    const cancel = form(page, "Cancel the sale");
    await field(cancel, "Why is the sale cancelled?").fill("Buyer withdrew");
    await button(cancel, "Cancel the sale").click();
    await expect(headerText(page, "Cancelled")).toBeVisible();
    await expect(page.getByText("₦2,000,000 paid on this sale can be refunded.")).toBeVisible();
    await link(page, "Refund money").click();
    await link(page, "Refund from this payment").click();
    const refund = form(page, "Refund money");
    await expect(refund.getByRole("checkbox", { name: /^Also take it from instalments already paid/ })).toBeChecked();
    await expect(field(refund, "Amount to refund (NGN)")).toHaveValue("2000000");
    await field(refund, "Payout reference").fill(`QA-PAYOUT-C-${ID}`);
    await field(refund, "Why is it being refunded?").fill("Sale cancelled");
    await button(refund, "Record the refund").click();
    await expect(page.getByText("No confirmed payment on this sale has money left to refund.")).toBeVisible();
    await page.goto(salePath);
    await expect(figure(page, "Paid")).toContainText(naira(0));
  });

  // D. Overdue, then a pending payment shown beside it, then confirmed.
  const saleDate = addMonths(today(), -3);
  const firstDue = addMonths(today(), -2);
  const lateInstalments = instalmentDues(firstDue).filter((due) => due < today()).length;
  const overdue = 2_000_000 + lateInstalments * 2_000_000;
  const caseD = `QA Case D ${P} ${ID}`;
  await s.step(
    `D. A sale from ${saleDate}, instalments from ${firstDue}, nothing paid`,
    `Overdue ${naira(overdue)} (deposit and ${lateInstalments} instalments); on Collections and the dashboard`,
    async () => {
      const { salePath: path } = await buyerWithSale(page, caseD, saleDate, firstDue);
      salePath = path;
      await expectFigures(page, path, "Overdue", { Paid: 0, Balance: PRICE, Overdue: overdue });
      await navTo(page, "Collections");
      const row = link(page.getByRole("list", { name: /Overdue buyers/ }), new RegExp(caseD));
      await expect(row).toContainText(naira(overdue));
      await expect(row).toContainText(/\d+ days overdue/);
      await navTo(page, "Home");
      await expect(link(region(page, "Needs attention"), new RegExp(caseD))).toBeVisible();
    }
  );
  await s.step("D. ₦1,000,000 recorded (waiting)", "Collections still lists it, with ₦1,000,000 waiting to be verified beside it (Q39: not enough to cover)", async () => {
    await recordOnSale(page, salePath, 1_000_000);
    await navTo(page, "Collections");
    const row = link(page.getByRole("list", { name: /Overdue buyers/ }), new RegExp(caseD));
    await expect(row).toContainText("₦1,000,000 waiting to be verified");
    await expect(row).toContainText(naira(overdue));
  });
  await s.step("D. Confirm the ₦1,000,000", `Paid ₦1,000,000, overdue ${naira(overdue - 1_000_000)}`, async () => {
    await page.goBack();
    await page.goto("/payments");
    const item = page.getByRole("list", { name: "To verify" }).getByRole("listitem").filter({ hasText: caseD });
    await button(item, "Confirm").click();
    await expect(statusWith(page, "Payment confirmed.")).toBeVisible();
    return expectFigures(page, salePath, "Overdue", { Paid: 1_000_000, Balance: PRICE - 1_000_000, Overdue: overdue - 1_000_000 });
  });
  await s.shot(page, "case-d");

  // E. Money with no name: unmatched, held on a buyer with no sale, then applied to a new sale (Q23).
  const caseE = `QA Case E ${P} ${ID}`;
  let held = "";
  await s.step("E. ₦1,000,000 with no buyer", "It waits in Unmatched", async () => {
    await addBuyer(page, caseE);
    await page.goto("/payments");
    await link(page, "Record a payment").click();
    const payment = await fillPayment(page, 1_000_000, { reference: `QA unmatched ${P} ${ID}` });
    await expect(payment).toContainText("No buyer chosen");
    await button(payment, "Save the payment").click();
    await expect(headerText(page, "Waiting to be verified")).toBeVisible();
    held = new URL(page.url()).pathname;
    await page.goto("/payments?list=unmatched");
    await expect(page.getByRole("list", { name: "Unmatched" }).locator(`a[href="${held}"]`)).toBeVisible();
  });
  await s.step("E. Match it to the buyer, no sale, and confirm", "Held on the buyer: ₦1,000,000", async () => {
    await page.goto(held);
    await button(region(page, "Match to a buyer"), "Match to a buyer").click();
    const match = form(page, "Match to a buyer");
    await field(match, "Find the buyer").fill(caseE);
    await button(match, `Choose ${caseE}`).click();
    await field(match, "Sale").selectOption({ label: "No sale: hold it on the buyer" });
    await button(match, "Save the match").click();
    await expect(statusWith(page, "Payment matched.")).toBeVisible();
    await confirmHere(page);
    await expect(region(page, "Where the money is").getByText("Held on the buyer", { exact: true }).locator("..")).toContainText("₦1,000,000");
  });
  await s.step("E. Record a sale for that buyer: the held money is offered and applied", "Paid ₦1,000,000 (on the deposit), balance ₦9,000,000", async () => {
    await openBuyer(page, caseE);
    const path = await recordSale(page, state.units.shift()!, today(), addMonths(today(), 1), async (sale) => {
      await expect(sale.getByRole("checkbox", { name: /^Apply ₦1,000,000 unapplied money to this sale/ })).toBeChecked();
    });
    return expectFigures(page, path, "On track", { Paid: 1_000_000, Balance: 9_000_000 });
  });
  await owner.context.close();
});

// ── 36. "As of" three past dates ────────────────────────────────────────────

test("36. As of past dates", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "36", "A sale on three past days, as corrected since and as recorded then", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  // Sold 50 days ago; instalment 1 due 20 days ago; instalment 2 later than today.
  const d0 = addDays(today(), -50);
  const firstDue = addDays(d0, 30);
  const [d1, d2, d3] = [addDays(d0, 10), addDays(d0, 40), addDays(today(), -1)];
  let salePath = "";

  await s.step("Sign in as the owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step(
    `A sale from ${d0} (instalments from ${firstDue}); the deposit paid on ${d0}; ₦2,000,000 paid on ${addDays(d0, 35)} rejected, then corrected to confirmed`,
    "Today: paid ₦4,000,000, balance ₦6,000,000, nothing overdue",
    async () => {
      ({ salePath } = await buyerWithSale(page, `QA AsOf ${testInfo.project.name} ${ID}`, d0, firstDue));
      await recordOnSale(page, salePath, 2_000_000, { paidOn: d0 });
      await confirmHere(page);
      await recordOnSale(page, salePath, 2_000_000, { paidOn: addDays(d0, 35) });
      await rejectHere(page, "Couldn't find it");
      await correctToConfirmed(page, "Found it after all");
      return expectFigures(page, salePath, "On track", { Paid: 4_000_000, Balance: 6_000_000, Overdue: 0 });
    },
    { critical: true }
  );
  // As corrected: every payment on the day it was paid. As recorded: what the
  // books said at the end of that day; this run recorded everything today.
  const days: [string, { Paid: number; Balance: number; Overdue: number }, { Paid: number; Balance: number; Overdue: number }][] = [
    [d1, { Paid: 2_000_000, Balance: 8_000_000, Overdue: 0 }, { Paid: 0, Balance: PRICE, Overdue: 2_000_000 }],
    [d2, { Paid: 4_000_000, Balance: 6_000_000, Overdue: 0 }, { Paid: 0, Balance: PRICE, Overdue: 4_000_000 }],
    [d3, { Paid: 4_000_000, Balance: 6_000_000, Overdue: 0 }, { Paid: 0, Balance: PRICE, Overdue: 4_000_000 }],
  ];
  for (const [day, corrected, recorded] of days) {
    await s.step(`On ${day}, as corrected since`, `Paid ${naira(corrected.Paid)}, balance ${naira(corrected.Balance)}, overdue ${naira(corrected.Overdue)}`, () =>
      asOf(page, salePath, day, "As corrected since", corrected)
    );
    await s.step(`On ${day}, as recorded then`, `Paid ${naira(recorded.Paid)}, balance ${naira(recorded.Balance)}, overdue ${naira(recorded.Overdue)}`, () =>
      asOf(page, salePath, day, "As recorded then", recorded)
    );
  }
  await s.shot(page, "as-of");
  await s.step("Back to today", "The past view closes", async () => {
    await button(region(page, "Where it stood on a day"), "Back to today").click();
    await expect(region(page, "Where it stood on a day").getByRole("region")).toHaveCount(0);
  });
  await owner.context.close();
});

// ── 37. Two browsers decide the same payment at once ────────────────────────

test("37. Two browsers at once", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "37", "Two browsers confirm and reject the same payment at the same moment", PHASE);
  const first = await newPerson(browser, testInfo);
  const second = await newPerson(browser, testInfo);
  let salePath = "";

  await s.step("Sign the owner in on two browsers", "Two dashboards", async () => {
    await signInAs(first, SEEDED.owner, "Adaeze");
    await signInAs(second, SEEDED.owner, "Adaeze");
    ({ salePath } = await buyerWithSale(first.page, `QA Race ${testInfo.project.name} ${ID}`));
  }, { critical: true });

  const race = async (secondRejects: boolean) => {
    const paymentPath = await recordOnSale(first.page, salePath, 2_000_000);
    await second.page.goto(paymentPath);
    await expect(headerText(second.page, "Waiting to be verified")).toBeVisible();
    if (secondRejects) {
      await button(second.page, "Reject").click();
      await field(form(second.page, "Reject"), "Why is it rejected?").fill("Not in the statement");
    }
    const secondButton = secondRejects ? button(form(second.page, "Reject"), "Reject the payment") : button(second.page, "Confirm");
    await Promise.all([button(first.page, "Confirm").click(), secondButton.click()]);
    // Each browser shows either its outcome or why it lost.
    const outcome = async (page: Page) => {
      const won = page.getByRole("status").filter({ hasText: /Payment (confirmed|rejected)\./ }).filter({ visible: true });
      const lost = page.getByRole("alert").filter({ hasText: /already|someone else/ }).filter({ visible: true });
      await expect(won.or(lost).first()).toBeVisible();
      return (await won.count()) > 0 ? "won" : `lost: ${(await lost.first().innerText()).trim()}`;
    };
    // Both at once: a snackbar goes after 4 s, and with a slow database the two
    // answers can come further apart than that (12 Dec, 37.2).
    const results = await Promise.all([outcome(first.page), outcome(second.page)]);
    expect(results.filter((result) => result === "won")).toHaveLength(1);
    // Both browsers agree after a reload; the history has one decision.
    await first.page.reload();
    await second.page.reload();
    const final = (await first.page.locator("header").getByText(/^(Confirmed|Rejected)$/).filter({ visible: true }).first().innerText()).trim();
    await expect(headerText(second.page, final)).toBeVisible();
    const history = await region(first.page, "History").innerText();
    expect((history.match(/^(Confirmed|Rejected)$/gm) ?? []).length).toBe(1);
    return `First: ${results[0]}; second: ${results[1]}; both now show ${final}.`;
  };

  await s.step("Confirm on one, reject on the other, at once", "Exactly one decision stands; the other browser is told it was decided elsewhere", () => race(true));
  await s.step("Confirm on both at once", "One confirmation; the other is told it is already confirmed", () => race(false));
  await s.step("The sale counts only what was confirmed", "Paid matches the confirmed payments: each ₦2,000,000", async () => {
    const api = apiAs(first);
    const sale = (await (await api.get(`/sales/${idOf(salePath)}`)).json()).data.sale;
    const payments = (await (await api.get(`/sales/${idOf(salePath)}/payments`)).json()).data.payments as { status: string; amountMinor: number }[];
    const confirmed = payments.filter((payment) => payment.status === "confirmed").reduce((total, payment) => total + payment.amountMinor, 0);
    expect(sale.figures.paidMinor).toBe(confirmed);
    return `Confirmed ${naira(confirmed / NAIRA)}, paid ${naira(sale.figures.paidMinor / NAIRA)}.`;
  });
  await first.context.close();
  await second.context.close();
});

// ── 38. Receipts ────────────────────────────────────────────────────────────

test("38. Receipts", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "38", "Receipts: upload, view, duplicate warning, another company's address, a file that isn't an image", PHASE);
  const owner = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const { page } = owner;
  const file = receiptFile();
  let salePath = "";

  await s.step("Sign in the owner and the Second Homes owner", "Dashboards", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(other, SEEDED.owner2, "Ibrahim");
    ({ salePath } = await buyerWithSale(page, `QA Receipt ${testInfo.project.name} ${ID}`));
  }, { critical: true });
  await s.step("Record ₦2,000,000 with a photo of the receipt", "Receipt added; shown on the form, then on the payment page", async () => {
    await page.goto(salePath);
    await link(region(page, "Payments"), "Record a payment").click();
    const payment = await fillPayment(page, 2_000_000, { receipt: file });
    await expect(payment.getByRole("img", { name: "The payment's receipt" })).toBeVisible();
    await button(payment, "Save the payment").click();
    await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
    state.receiptPayment = new URL(page.url()).pathname;
    const image = region(page, "Receipt").getByRole("img", { name: "The payment's receipt" });
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    state.receiptId = (await (await apiAs(owner).get(`/payments/${idOf(state.receiptPayment)}`)).json()).data.payment.receipt.id;
  }, { critical: true });
  await s.shot(page, "receipt");
  await s.step("Add the same receipt to another payment", "A warning names the first payment; once saved, both are flagged as possible duplicates", async () => {
    await page.goto(salePath);
    await link(region(page, "Payments"), "Record a payment").click();
    const payment = await fillPayment(page, 100_000, { receipt: file });
    await expect(messageWith(payment, "already on another payment")).toBeVisible();
    await expect(link(payment, "View that payment")).toHaveAttribute("href", need(state.receiptPayment, "receiptPayment"));
    await button(payment, "Save the payment").click();
    await expect(region(page, "Possible duplicates")).toBeVisible();
  });
  await s.step("Choose a file that isn't an image (a PDF named .png)", "Refused: A receipt must be a photo or screenshot (JPEG, PNG or WebP).", async () => {
    await page.goto("/payments/new");
    const payment = form(page, "Record a payment");
    await field(payment, "Receipt (optional)").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: Buffer.from("%PDF-1.7 not an image") });
    await expect(messageWith(payment, "A receipt must be a photo or screenshot (JPEG, PNG or WebP).")).toBeVisible();
    await expect(payment.getByText(/Receipt added/)).toHaveCount(0);
  });
  await s.step("Second Homes types the payment's address", "Payment not found.; no receipt shown", async () => {
    await other.page.goto(need(state.receiptPayment, "receiptPayment"));
    await expect(messageWith(other.page, "Payment not found.")).toBeVisible();
    await expect(other.page.getByRole("img", { name: "The payment's receipt" })).toHaveCount(0);
  });
  await s.step("Attack: Second Homes asks for the receipt file by its id", "404, no bytes", async () => {
    const res = await apiAs(other).get(`/files/receipts/${need(state.receiptId, "receiptId")}`);
    expect(res.status()).toBe(404);
    expect((await res.body()).includes(ONE_PIXEL.subarray(0, 8))).toBe(false);
    return `Status ${res.status()}.`;
  });
  await owner.context.close();
  await other.context.close();
});

// ── 39. Who may do what ─────────────────────────────────────────────────────

test("39. Permissions", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "39", "Record payments (Tunde), no payment permissions (Ngozi), and the Owner/Admin-only steps", PHASE);
  const tunde = await newPerson(browser, testInfo);
  const ngozi = await newPerson(browser, testInfo);
  let unmatched = "";

  await s.step("Sign in Tunde and Ngozi", "Dashboards", async () => {
    await signInAs(tunde, REP1.email, REP1.firstName);
    await signInAs(ngozi, REP2.email, REP2.firstName);
  }, { critical: true });
  await s.step("Tunde (record payments) records money with no buyer", "Saved, waiting; he sees no Confirm or Reject", async () => {
    await navTo(tunde.page, "Payments");
    await expect(tunde.page.getByText("Money that came in without a buyer")).toBeVisible();
    await expect(link(tunde.page, "To verify")).toHaveCount(0);
    await link(tunde.page, "Record a payment").click();
    const payment = await fillPayment(tunde.page, 300_000, { reference: `QA rep ${testInfo.project.name} ${ID}` });
    await button(payment, "Save the payment").click();
    await expect(headerText(tunde.page, "Waiting to be verified")).toBeVisible();
    unmatched = new URL(tunde.page.url()).pathname;
    await expect(button(tunde.page, "Confirm")).toHaveCount(0);
    await expect(button(tunde.page, "Reject")).toHaveCount(0);
  });
  await s.step("Tunde opens the reverse and refund pages by address", "No access to either", async () => {
    await tunde.page.goto(`${need(state.casePayment, "casePayment")}/reverse`);
    await expect(tunde.page.getByText("You do not have access to this.")).toBeVisible();
    await tunde.page.goto(`${need(state.casePayment, "casePayment")}/refund`);
    await expect(tunde.page.getByText("You do not have access to this.")).toBeVisible();
  });
  await s.step("Attack: Tunde confirms, reverses, refunds and records a sale through the API", "403 for each", async () => {
    const api = apiAs(tunde);
    const key = () => ({ "Idempotency-Key": crypto.randomUUID() });
    const post = (url: string, data: unknown) =>
      tunde.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", ...key() }, data });
    const codes = [
      (await post(`/payments/${idOf(unmatched)}/confirm`, {})).status(),
      (await post(`/payments/${idOf(need(state.casePayment, "casePayment"))}/reverse`, { amountMinor: 100, reason: "x" })).status(),
      (await post(`/payments/${idOf(need(state.casePayment, "casePayment"))}/refund`, { amountMinor: 100, method: "bank_transfer", payoutReference: "x", paidOutAt: today(), reason: "x" })).status(),
    ];
    void api;
    expect(codes).toEqual([403, 403, 403]);
    return `Status codes: ${codes.join(", ")}.`;
  });
  await s.step("Ngozi (no payment permissions) has no Payments menu, and the page says so", "No menu item; Your role doesn't include payments.", async () => {
    await expect(ngozi.page.getByRole("navigation").getByRole("link", { name: "Payments", exact: true })).toHaveCount(0);
    await ngozi.page.goto("/payments/new");
    await expect(ngozi.page.getByText("Your role doesn't include payments.")).toBeVisible();
    const res = await ngozi.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/payments`, {
      headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      data: { amountMinor: 100, paidAt: today(), method: "bank_transfer" },
    });
    expect(res.status()).toBe(403);
  });
  await s.step("Ngozi opens Collections", "Her own buyers only: the seeded Sola Martins is overdue; no downloads", async () => {
    await navTo(ngozi.page, "Collections");
    await expect(heading1(ngozi.page, "Collections")).toBeVisible();
    const rows = ngozi.page.getByRole("list", { name: /Overdue buyers/ });
    await expect(rows.getByRole("link").filter({ hasText: "Sola Martins" })).toBeVisible();
    await expect(rows.getByRole("link").filter({ hasText: "QA Case D" })).toHaveCount(0);
    await expect(button(ngozi.page, "Payments (CSV)")).toHaveCount(0);
  });
  await s.step("Tunde opens a QA sale by address (not his buyer)", "Sale not found.", async () => {
    await tunde.page.goto(need(state.caseSale, "caseSale"));
    await expect(messageWith(tunde.page, "Sale not found.")).toBeVisible();
  });
  await tunde.context.close();
  await ngozi.context.close();
});

// ── 40. Isolation and attacks ───────────────────────────────────────────────

test("40. Isolation and attacks", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "40", "Another company's money, operators, unknown keys, script in fields, replayed keys", PHASE);
  const owner = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const { page } = owner;
  let dialogs = 0;
  page.on("dialog", () => (dialogs += 1));

  await s.step("Sign in the Demo owner and the Second Homes owner", "Dashboards", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(other, SEEDED.owner2, "Ibrahim");
  }, { critical: true });
  await s.step("Second Homes types a Demo sale's address", "Sale not found.", async () => {
    await other.page.goto(need(state.caseSale, "caseSale"));
    await expect(messageWith(other.page, "Sale not found.")).toBeVisible();
  });
  await s.step("Attack: Second Homes calls the money APIs with Demo ids", "404 for every read and write", async () => {
    const saleId = idOf(need(state.caseSale, "caseSale"));
    const paymentId = idOf(need(state.casePayment, "casePayment"));
    const api = apiAs(other);
    const post = (url: string, data: unknown) =>
      other.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, data });
    const codes = [
      (await api.get(`/sales/${saleId}`)).status(),
      (await api.get(`/sales/${saleId}/payments`)).status(),
      (await api.get(`/sales/${saleId}/position?asOf=${today()}`)).status(),
      (await api.get(`/payments/${paymentId}`)).status(),
      (await post(`/payments/${paymentId}/reject`, { reason: "Not in our bank statement" })).status(),
      (await post(`/payments/${paymentId}/reverse`, { amountMinor: 100, reason: "The transfer bounced back" })).status(),
      (await post("/payments", { amountMinor: 100, paidAt: today(), method: "bank_transfer", saleId })).status(),
    ];
    expect(codes, `Status codes: ${codes.join(", ")}`).toEqual([404, 404, 404, 404, 404, 404, 404]);
    return `Status codes: ${codes.join(", ")}.`;
  });
  await s.step("Attack: operators and unknown keys in money requests", "400 for each; nothing recorded", async () => {
    const post = (url: string, data: unknown) =>
      owner.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, data });
    const api = apiAs(owner);
    const codes = [
      (await api.get("/payments?list[$ne]=x")).status(),
      (await api.get(`/sales/${idOf(need(state.caseSale, "caseSale"))}/position?asOf[$gt]=`)).status(),
      (await api.get("/collections?overdueSince[$lt]=2030-01-01")).status(),
      (await api.get("/exports/payments?from[$gt]=2026-01-01")).status(),
      (await post("/payments", { amountMinor: { $gt: 0 }, paidAt: today(), method: "bank_transfer" })).status(),
      (await post("/payments", { amountMinor: 100, paidAt: today(), method: "bank_transfer", isConfirmed: true })).status(),
      (await post("/payments", { amountMinor: -500, paidAt: today(), method: "bank_transfer" })).status(),
      (await post("/payments", { amountMinor: 100, paidAt: addDays(today(), 2), method: "bank_transfer" })).status(),
    ];
    expect(codes, `Status codes: ${codes.join(", ")}`).toEqual([400, 400, 400, 400, 400, 400, 400, 400]);
    return `Status codes: ${codes.join(", ")}.`;
  });
  await s.step("A replayed Idempotency-Key returns the first payment, not a second one", "Same payment id; one payment saved", async () => {
    const key = crypto.randomUUID();
    const reference = `QA replay ${testInfo.project.name} ${ID}`;
    const post = () =>
      owner.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/payments`, {
        headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": key },
        data: { amountMinor: 12_300, paidAt: today(), method: "bank_transfer", reference },
      });
    const [a, b] = [await post(), await post()];
    const ids = [(await a.json()).data.payment.id, (await b.json()).data.payment.id];
    expect(ids[0]).toBe(ids[1]);
    return `Both answers name ${ids[0]}.`;
  });
  await s.step("Script typed as a reference and a sender's name", "Shown as plain text on the payment and in the queue; no script runs", async () => {
    const { salePath } = await buyerWithSale(page, `QA Script ${testInfo.project.name} ${ID}`);
    await recordOnSale(page, salePath, 50_000, { reference: SCRIPT, sender: SCRIPT });
    await expect(region(page, "Details").getByText(SCRIPT).first()).toBeVisible();
    await page.goto("/payments");
    await expect(page.getByText(`From ${SCRIPT}`).first()).toBeVisible();
    expect(dialogs).toBe(0);
  });
  await s.step("A negative or empty amount in the form", "Please enter the amount as a number above zero", async () => {
    await page.goto("/payments/new");
    const payment = form(page, "Record a payment");
    await field(payment, "Amount (NGN)").fill("-500");
    await field(payment, "How it was paid").selectOption({ label: "Cash" });
    await button(payment, "Save the payment").click();
    await expect(messageWith(payment, "Please enter the amount as a number above zero")).toBeVisible();
  });
  await owner.context.close();
  await other.context.close();
});

// ── 41. The seeded money, read only, against the seed's hand calculation ────

test("41. Seeded money", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "41", "The seeded sales and payments (spec §11) show the figures worked out by hand; read only", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  // The seed fixed its dates on the day it ran, so each case's figures are
  // worked out from its sale's first due date (12 monthly instalments of
  // ₦875,000 on Palm Grove's 12-month plan) and today:
  // - Bola: the deposit and instalment 1 paid; any later instalment due before today is overdue.
  // - Emeka: ₦500,000 of instalment 1 paid; ₦375,000 left on it, then ₦875,000 each.
  // - Sola: nothing paid on any instalment.
  const INSTALMENT = 875_000;
  const firstDue: Record<string, string> = {};
  const dues = (buyer: string) => instalmentDues(firstDue[buyer], 12);
  const lateAfter = (buyer: string, paidInstalments: number) => dues(buyer).slice(paidInstalments).filter((due) => due < today()).length;

  const saleOf = async (buyer: string) => {
    await openBuyer(page, buyer);
    await region(page, "Sales").getByRole("list").getByRole("link").first().click();
    await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
    return new URL(page.url()).pathname;
  };

  await s.step("Sign in as the owner", "Dashboard", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    const api = apiAs(owner);
    for (const name of ["Bola Adebayo", "Emeka Nwachukwu", "Sola Martins"]) {
      const [buyer] = (await (await api.get(`/buyers?search=${encodeURIComponent(name)}`)).json()).data.buyers;
      const [sale] = (await (await api.get(`/sales?buyerId=${buyer.id}`)).json()).data.sales;
      firstDue[name] = sale.plan.firstDueDate;
    }
    return `First instalments due: ${Object.entries(firstDue).map(([name, date]) => `${name} ${date}`).join("; ")}.`;
  }, { critical: true });
  const bolaOverdue = lateAfter("Bola Adebayo", 1) * INSTALMENT;
  const emekaFirstLate = dues("Emeka Nwachukwu")[0] < today();
  const emekaOverdue = (emekaFirstLate ? 375_000 : 0) + lateAfter("Emeka Nwachukwu", 1) * INSTALMENT;
  const solaLate = lateAfter("Sola Martins", 0);
  const cases: [string, string, string, Record<string, number>][] = [
    ["Bola Adebayo", "Deposit, and a payment rejected then corrected", bolaOverdue ? "Overdue" : "On track", { Paid: 5_375_000, Balance: 9_625_000, Overdue: bolaOverdue }],
    [
      "Emeka Nwachukwu",
      "Partly paid: ₦5,000,000 on the deposit and instalment 1",
      emekaOverdue ? "Overdue" : "On track",
      { Paid: 5_000_000, Balance: 10_000_000, Overdue: emekaOverdue, "Next due": emekaFirstLate ? INSTALMENT : 375_000 },
    ],
    ["Sola Martins", `Overdue: ${solaLate} instalments of ₦875,000; one payment reversed`, "Overdue", { Paid: 4_500_000, Balance: 10_500_000, Overdue: solaLate * INSTALMENT }],
    ["Kunle Adeyemi", "Overpaid: ₦15,500,000 on ₦15,000,000", "Fully paid", { Paid: 15_000_000, Balance: 0, Credit: 500_000 }],
    ["Grace Okon", "Fully paid outright", "Fully paid", { Paid: 18_500_000, Balance: 0 }],
    ["Musa Danjuma", "Cancelled; the deposit refunded", "Cancelled", { Paid: 0 }],
  ];
  for (const [buyer, what, status, figures] of cases) {
    await s.step(`${buyer}: ${what}`, `${status}; ${Object.entries(figures).map(([label, amount]) => `${label} ${naira(amount)}`).join(", ")}`, async () => {
      const path = await saleOf(buyer);
      return expectFigures(page, path, status, figures);
    });
  }
  await s.step("Sola Martins' payments", "Confirmed deposit, a reversed payment, and ₦500,000 with a receipt waiting to be verified", async () => {
    await saleOf("Sola Martins");
    const payments = region(page, "Payments");
    await expect(payments.getByText("Confirmed", { exact: true })).toBeVisible();
    await expect(payments.getByText("Reversed", { exact: true })).toBeVisible();
    await expect(payments.getByText("Waiting to be verified", { exact: true })).toBeVisible();
    await expect(payments.getByRole("link", { name: "₦500,000" })).toBeVisible();
  });
  await s.shot(page, "seeded-overdue");
  await s.step("Rita Ugo: money held with no sale", "No sale; recording one offers her ₦1,000,000 (Q23); the form is left without saving", async () => {
    await openBuyer(page, "Rita Ugo");
    await expect(region(page, "Sales")).toContainText("No sale yet.");
    // UI-M: with no sale, Record a sale is the page's main action (the FAB
    // on a phone, the header button on a desktop); neither the Stage card nor
    // the Sales card repeats it.
    await openMainAction(page, "Record a sale");
    const sale = form(page, "Record a sale");
    await field(sale, "Estate").selectOption({ label: "Palm Grove Estate" });
    await field(sale, "Unit").selectOption({ index: 1 });
    await field(sale, "How they pay").selectOption({ label: "Plan: Outright" });
    await button(sale, "Show the schedule").click();
    await expect(sale.getByRole("checkbox", { name: /^Apply ₦1,000,000 unapplied money to this sale/ })).toBeChecked();
    await button(sale, "Cancel").click();
    await expect(heading1(page, "Rita Ugo")).toBeVisible();
  });
  await s.step("Payments: the seeded unmatched money and the waiting receipt", "Unmatched lists ₦250,000 from J. Okoro; To verify lists Sola's ₦500,000", async () => {
    await page.goto("/payments?list=unmatched");
    await expect(page.getByRole("list", { name: "Unmatched" }).getByRole("listitem").filter({ hasText: "J. Okoro" })).toContainText("₦250,000");
    await page.goto("/payments");
    await expect(page.getByRole("list", { name: "To verify" }).getByRole("listitem").filter({ hasText: "Sola Martins" })).toContainText("₦500,000");
  });
  await s.step("Collections lists Sola Martins, not covered by the smaller pending payment (Q39)", `${naira(solaLate * 875_000)} overdue, ₦500,000 waiting beside it, rep Ngozi Eze`, async () => {
    await navTo(page, "Collections");
    const row = link(page.getByRole("list", { name: /Overdue buyers/ }), /Sola Martins/);
    await expect(row).toContainText(naira(solaLate * 875_000));
    await expect(row).toContainText("₦500,000 waiting to be verified");
    await expect(row).toContainText("Rep: Ngozi Eze");
  });
  await s.shot(page, "collections");
  await s.step("Download payments and sales with balances", "Both files; the seeded payments by reference; Sola's sale with its overdue figure", async () => {
    const download = async (label: string) => {
      const file = page.waitForEvent("download");
      await button(page, label).click();
      return readFile((await (await file).path())!, "utf8");
    };
    const payments = await download("Payments (CSV)");
    for (const reference of ["SEED-ONTIME-2", "SEED-LATE-2", "SEED-LATE-3", "SEED-CANCEL-1", "SEED-UNMATCHED-1"]) expect(payments).toContain(reference);
    const sales = await download("Sales with balances (CSV)");
    const sola = sales.split("\r\n").find((line) => line.startsWith("Sola Martins,"));
    expect(sola).toContain(`${(solaLate * 875_000).toFixed(2)}`);
  });
  await owner.context.close();
});

// ── 42. Accessibility ───────────────────────────────────────────────────────

test("42. Accessibility", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "42", "Accessibility of the Phase 4 screens", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  const check = (name: string, open: () => Promise<void>) =>
    s.step(`${name}: labels, button names, visible focus`, "Every field labelled, every button named, focus visible on everything reachable with Tab", async () => {
      await open();
      const report = await auditScreen(page);
      const problems = [
        ...report.unlabeled.map((f) => `unlabelled ${f}`),
        ...report.unnamedButtons.map((b) => `unnamed ${b}`),
        ...report.noFocusStyle.map((f) => `no visible focus on ${f}`),
      ];
      expect(problems, problems.join("; ")).toEqual([]);
    });

  await s.step("Sign in as the owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await check("Payments (To verify)", async () => {
    await navTo(page, "Payments");
    await expect(heading1(page, "Payments")).toBeVisible();
  });
  await check("Record a payment", async () => {
    await page.goto("/payments/new");
    await expect(form(page, "Record a payment")).toBeVisible();
  });
  await check("A payment with the reject form open", async () => {
    await page.goto(need(state.receiptPayment, "receiptPayment"));
    await button(page, "Reject").click();
  });
  await check("A sale's page", async () => {
    await page.goto(need(state.journeySale, "journeySale"));
    await expect(region(page, "Where it stands")).toBeVisible();
  });
  await check("Refund money", async () => {
    // A payment with money left to refund (case C's was refunded in full).
    await page.goto(`${need(state.refundable, "refundable")}/refund`);
    await expect(form(page, "Refund money")).toBeVisible();
  });
  await check("Collections", async () => {
    await navTo(page, "Collections");
    await expect(heading1(page, "Collections")).toBeVisible();
  });
  await s.step("Confirm a payment with the keyboard only", "Tab to Confirm, Enter confirms", async () => {
    await page.goto(need(state.receiptPayment, "receiptPayment"));
    await button(page, "Confirm").focus();
    await page.keyboard.press("Enter");
    await expect(statusWith(page, "Payment confirmed.")).toBeVisible();
  });
  await owner.context.close();
});

// ── 43. Request times of the Phase 4 screens ────────────────────────────────

const timedScreen = async (page: Page, open: () => Promise<void>, waitFor = /./) => {
  const seen: string[] = [];
  const onDone = (request: Request) => {
    if (!request.url().startsWith(WALKTHROUGH.apiUrl) || request.method() === "OPTIONS") return;
    const url = new URL(request.url());
    const path = url.pathname.replace("/api/v1", "").replace(/[a-f0-9]{24}/g, ":id");
    seen.push(`${request.method()} ${path} ${Math.round(request.timing().responseEnd)} ms`);
  };
  page.on("requestfinished", onDone);
  await open();
  await expect.poll(() => seen.some((line) => waitFor.test(line)), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(1500);
  page.off("requestfinished", onDone);
  return seen.join("; ");
};

test("43. Request times", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "43", "Request times of the Phase 4 screens", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  let paymentPath = "";

  await s.step("Sign in as the owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step("Open Collections", "One request: figures and the overdue list", () =>
    timedScreen(page, async () => {
      await navTo(page, "Collections");
      await expect(region(page, "Collections figures")).toBeVisible();
    }, /^GET \/collections /)
  );
  await s.step("Open Payments (To verify)", "The queue in one request", () =>
    timedScreen(page, async () => {
      await navTo(page, "Payments");
      await expect(heading1(page, "Payments")).toBeVisible();
    }, /^GET \/payments /)
  );
  await s.step("Open a sale", "The sale, its payments", () =>
    timedScreen(page, async () => {
      await page.goto(need(state.journeySale, "journeySale"));
      await expect(region(page, "Where it stands")).toBeVisible();
    }, /^GET \/sales\/:id\/payments /)
  );
  await s.step("Record a payment on a QA sale", "One upload-free write", () =>
    timedScreen(page, async () => {
      paymentPath = await recordOnSale(page, need(state.caseSale, "caseSale"), 10_000);
    }, /^POST \/payments /)
  );
  await s.step("Reject it (the QA sale is fully paid; nothing else changes)", "One write", () =>
    timedScreen(page, async () => {
      await page.goto(paymentPath);
      await rejectHere(page, "Request-time check");
    }, /^POST \/payments\/:id\/reject /)
  );
  await s.step("A sale as of a past day", "One request", () =>
    timedScreen(page, async () => {
      await asOf(page, need(state.journeySale, "journeySale"), today(), "As corrected since", { Paid: PRICE, Balance: 0, Overdue: 0 });
    }, /^GET \/sales\/:id\/position/)
  );
  await s.step("Home with the collections figures", "The dashboard in one request", () =>
    timedScreen(page, async () => {
      await navTo(page, "Home");
      await expect(link(page, /Collected this month/)).toBeVisible();
    }, /^GET \/dashboard /)
  );
  await owner.context.close();
});

// ── 44–48. The rest of the money steps through the screens ──────────────────
//
// Each scenario sets up its own QA estate (removed by the walkthrough reset)
// with its own buyers, sales and payments. Units cost ₦10,000,000; the plans
// are "QA 4 months" (₦2,000,000 deposit, 4 × ₦2,000,000) and "QA 3 months"
// (₦2,000,000 deposit, the rest in 3 equal instalments).

interface IQaEstate {
  name: string;
  units: string[];
}

const qaEstate = async (owner: Person, tag: string, unitCount: number): Promise<IQaEstate> => {
  const api = apiAs(owner);
  const name = `QA Money ${tag} ${ID}`;
  const estate = await api.write("post", "/estates", { name, location: { region: "Lagos", city: "Epe" }, description: "Walkthrough money scenarios." });
  expect(estate.status()).toBe(201);
  const estateId = (await estate.json()).data.estate.id;
  const units: string[] = [];
  for (let n = 1; n <= unitCount; n++) {
    const unit = await api.write("post", "/units", { estateId, label: `Q-${n}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: PRICE * NAIRA });
    expect(unit.status()).toBe(201);
    units.push(`Q-${n}`);
  }
  for (const [planName, count] of [[PLAN, 4], ["QA 3 months", 3]] as const) {
    const plan = await api.write("post", "/payment-plans", {
      estateId,
      name: planName,
      depositType: "fixed",
      depositMinor: 2_000_000 * NAIRA,
      instalmentCount: count,
      instalmentAmountRule: "equal_split",
      frequency: "monthly",
    });
    expect(plan.status()).toBe(201);
  }
  return { name, units };
};

const qaSale = async (page: Page, estate: IQaEstate, buyer: string) => {
  const buyerPath = await addBuyer(page, buyer);
  const salePath = await recordSale(page, estate.units.shift()!, today(), addMonths(today(), 1), undefined, estate.name);
  return { buyerPath, salePath };
};

// A write as someone, with a fresh Idempotency-Key.
const postAs = (person: Person, url: string, data: unknown) =>
  person.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1${url}`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    data,
  });

const scheduleRow = (page: Page, index: number) => region(page, "Schedule").getByRole("listitem").nth(index);

const changePlanTo = async (page: Page, salePath: string, price: number, plan: string, firstDue: string, reason: string, preview: (lines: Locator) => Promise<void>) => {
  await page.goto(salePath);
  await link(page, "Change the plan").click();
  await expect(heading1(page, "Change the plan")).toBeVisible();
  const change = form(page, "Change the plan");
  await field(change, "Price (NGN)").fill(String(price));
  await field(change, "How they pay").selectOption({ label: `Plan: ${plan}` });
  await field(change, "First instalment due").fill(firstDue);
  await button(change, "Show the schedule").click();
  await preview(region(change, "The schedule").getByRole("listitem"));
  await field(change, "Why is it changing?").fill(reason);
  await button(change, "Save the new plan").click();
  await expect(page).toHaveURL(new RegExp(`${salePath}$`));
};

// ── 44. A plan change: kept instalments, new terms, credit applied ──────────

test("44. Plan change", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "44", "A plan change through the screens: price and terms changed with a reason, kept instalments, credit applied", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;
  const buyer = `QA Plan Change ${P} ${ID}`;
  let estate: IQaEstate = { name: "", units: [] };
  let salePath = "";
  let buyerPath = "";

  await s.step("Sign in as the owner and set up a QA estate with the plans QA 4 months and QA 3 months", "Dashboard; the estate exists", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    estate = await qaEstate(owner, `Plan ${P}`, 1);
    return estate.name;
  }, { critical: true });
  await s.step("A sale at ₦10,000,000 on QA 4 months; ₦3,000,000 confirmed", "Paid ₦3,000,000, balance ₦7,000,000; the deposit paid, instalment 1 ₦1,000,000 of ₦2,000,000", async () => {
    ({ salePath, buyerPath } = await qaSale(page, estate, buyer));
    await recordOnSale(page, salePath, 3_000_000);
    await confirmHere(page);
    const figures = await expectFigures(page, salePath, "On track", { Paid: 3_000_000, Balance: 7_000_000 });
    await expect(scheduleRow(page, 1)).toContainText("₦1,000,000 of ₦2,000,000 paid");
    return figures;
  }, { critical: true });
  const firstDue = addMonths(today(), 2);
  await s.step(
    "Change it to ₦13,000,000 on QA 3 months, with a reason",
    "The schedule shown first: the deposit and instalment 1 kept; 3 new instalments of ₦3,000,000 (₦13,000,000 − ₦4,000,000 kept = ₦9,000,000); paid ₦3,000,000, balance ₦10,000,000",
    async () => {
      await changePlanTo(page, salePath, 13_000_000, "QA 3 months", firstDue, "Buyer upgraded to a corner plot price", async (lines) => {
        await expect(lines).toHaveCount(6);
        await expect(lines.nth(0)).toContainText("Kept: money already on it");
        await expect(lines.nth(0)).toContainText("₦2,000,000");
        await expect(lines.nth(1)).toContainText("Kept: money already on it");
        await expect(lines.nth(1)).toContainText("₦2,000,000");
        for (const k of [2, 3, 4]) {
          await expect(lines.nth(k)).toContainText(`Instalment ${k}`);
          await expect(lines.nth(k)).toContainText("₦3,000,000");
        }
        await expect(lines.nth(5)).toContainText("₦13,000,000");
      });
      const figures = await expectFigures(page, salePath, "On track", { Price: 13_000_000, Paid: 3_000_000, Balance: 10_000_000 });
      await expect(page.getByText("Terms: QA 3 months")).toBeVisible();
      await expect(region(page, "Schedule").getByRole("listitem")).toHaveCount(5);
      await expect(scheduleRow(page, 1)).toContainText("₦1,000,000 of ₦2,000,000 paid");
      await expect(scheduleRow(page, 4)).toContainText("₦3,000,000");
      return figures;
    }
  );
  await s.step("The buyer's timeline", "Plan changed: price ₦10,000,000 → ₦13,000,000; Terms: QA 4 months → QA 3 months; the reason", async () => {
    await page.goto(buyerPath);
    const timeline = region(page, "Timeline");
    await expect(timeline).toContainText("Plan changed: price ₦10,000,000 → ₦13,000,000");
    await expect(timeline).toContainText("Terms: QA 4 months → QA 3 months");
    await expect(timeline).toContainText("Reason: Buyer upgraded to a corner plot price");
  });
  await s.step("₦10,500,000 more confirmed", "₦13,500,000 against ₦13,000,000: Fully paid, paid ₦13,000,000, balance ₦0, credit ₦500,000", async () => {
    await recordOnSale(page, salePath, 10_500_000);
    await confirmHere(page);
    return expectFigures(page, salePath, "Fully paid", { Paid: 13_000_000, Balance: 0, Credit: 500_000 });
  });
  await s.step(
    "Change it to ₦14,000,000 on QA 4 months, with a reason: the credit is applied",
    "All 5 instalments kept (₦13,000,000); 4 new of ₦250,000 (₦1,000,000); the ₦500,000 credit pays instalments 5 and 6: paid ₦13,500,000, balance ₦500,000, no credit",
    async () => {
      await changePlanTo(page, salePath, 14_000_000, PLAN, addMonths(today(), 6), "Survey fee added to the price", async (lines) => {
        await expect(lines).toHaveCount(10);
        for (const k of [5, 6, 7, 8]) await expect(lines.nth(k)).toContainText("₦250,000");
        await expect(lines.nth(9)).toContainText("₦14,000,000");
      });
      const figures = await expectFigures(page, salePath, "On track", { Price: 14_000_000, Paid: 13_500_000, Balance: 500_000 });
      await expect(figure(page, "Credit")).toHaveCount(0);
      await expect(scheduleRow(page, 5)).toContainText("Paid");
      await expect(scheduleRow(page, 6)).toContainText("Paid");
      await expect(scheduleRow(page, 7)).toContainText("₦250,000");
      await page.goto(buyerPath);
      await expect(region(page, "Timeline")).toContainText("Plan changed: price ₦13,000,000 → ₦14,000,000");
      await expect(region(page, "Timeline")).toContainText("Terms: QA 3 months → QA 4 months");
      return figures;
    }
  );
  await s.shot(page, "plan-change");
  await owner.context.close();
});

// ── 45. A payment moved to the right buyer's sale (re-match) ────────────────

test("45. Re-match", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "45", "A payment confirmed on the wrong buyer's sale, moved to the right one with a reason (Owner/Admin only)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const tunde = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;
  const wrong = `QA Rematch Wrong ${P} ${ID}`;
  const right = `QA Rematch Right ${P} ${ID}`;
  let estate: IQaEstate = { name: "", units: [] };
  let wrongSale = "";
  let rightSale = "";
  let rightBuyer = "";
  let payment = "";

  await s.step("Sign in the owner and Tunde; set up a QA estate", "Dashboards; the estate exists", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(tunde, REP1.email, REP1.firstName);
    estate = await qaEstate(owner, `Rematch ${P}`, 2);
    return estate.name;
  }, { critical: true });
  await s.step("Two buyers, each with a ₦10,000,000 sale", "Both: paid ₦0, balance ₦10,000,000", async () => {
    ({ salePath: wrongSale } = await qaSale(page, estate, wrong));
    ({ salePath: rightSale, buyerPath: rightBuyer } = await qaSale(page, estate, right));
    await expectFigures(page, wrongSale, "On track", { Paid: 0, Balance: PRICE });
    return expectFigures(page, rightSale, "On track", { Paid: 0, Balance: PRICE });
  }, { critical: true });
  await s.step("₦2,000,000 recorded and confirmed on the wrong buyer's sale", "Wrong: paid ₦2,000,000, balance ₦8,000,000; right: paid ₦0", async () => {
    payment = await recordOnSale(page, wrongSale, 2_000_000);
    await confirmHere(page);
    const figures = await expectFigures(page, wrongSale, "On track", { Paid: 2_000_000, Balance: 8_000_000 });
    await expectFigures(page, rightSale, "On track", { Paid: 0, Balance: PRICE });
    return figures;
  }, { critical: true });
  await s.step("Tunde (a sales rep) opens the payment, then tries to move it through the API", "No Move action; the API answers 403 (Owner/Admin only); nothing moves", async () => {
    await tunde.page.goto(payment);
    await expect(heading1(tunde.page, /Payment/).or(tunde.page.getByText("Payment not found."))).toBeVisible();
    await expect(button(tunde.page, "Move to another buyer or sale")).toHaveCount(0);
    const detail = await (await apiAs(owner).get(`/payments/${idOf(payment)}`)).json();
    const saleId = idOf(rightSale);
    const res = await postAs(tunde, `/payments/${idOf(payment)}/match`, {
      buyerId: idOf(rightBuyer),
      saleId,
      supersedesEventId: detail.data.payment.currentMatchEventId,
      reason: "Rep trying to move it",
    });
    expect(res.status()).toBe(403);
    await expectFigures(page, wrongSale, "On track", { Paid: 2_000_000, Balance: 8_000_000 });
    return `Status ${res.status()}.`;
  });
  await s.step("The owner moves it to the right buyer's sale, with a reason", "Payment moved; wrong: paid ₦0, balance ₦10,000,000; right: paid ₦2,000,000, balance ₦8,000,000", async () => {
    await page.goto(payment);
    await button(region(page, "Move to another buyer or sale"), "Move to another buyer or sale").click();
    const move = form(page, "Move to another buyer or sale");
    await field(move, "Find the buyer").fill(right);
    await button(move, `Choose ${right}`).click();
    await expect(field(move, "Sale").locator("option")).toHaveCount(2);
    const options = await field(move, "Sale").locator("option").allTextContents();
    await field(move, "Sale").selectOption({ label: options.find((text) => text.includes(estate.name))! });
    await field(move, "Why is it moving?").fill("Transfer was for the other buyer");
    await button(move, "Save the match").click();
    await expect(statusWith(page, "Payment moved.")).toBeVisible();
    await expect(region(page, "History")).toContainText(`Matched to ${right}`);
    await expect(region(page, "History")).toContainText("Transfer was for the other buyer");
    const after = await expectFigures(page, wrongSale, "On track", { Paid: 0, Balance: PRICE });
    return `${after}; ${await expectFigures(page, rightSale, "On track", { Paid: 2_000_000, Balance: 8_000_000 })}`;
  });
  await s.shot(page, "rematch");
  await owner.context.close();
  await tunde.context.close();
});

// ── 46. A partial reversal, then the rest ───────────────────────────────────

test("46. Partial reversal", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "46", "Part of a confirmed payment reversed, then the rest", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;
  let estate: IQaEstate = { name: "", units: [] };
  let salePath = "";
  let payment = "";

  await s.step("Sign in as the owner and set up a QA estate", "Dashboard; the estate exists", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    estate = await qaEstate(owner, `Reverse ${P}`, 1);
    return estate.name;
  }, { critical: true });
  await s.step("A ₦10,000,000 sale; ₦4,000,000 confirmed", "Paid ₦4,000,000, balance ₦6,000,000", async () => {
    ({ salePath } = await qaSale(page, estate, `QA Partial Reverse ${P} ${ID}`));
    payment = await recordOnSale(page, salePath, 4_000_000);
    await confirmHere(page);
    return expectFigures(page, salePath, "On track", { Paid: 4_000_000, Balance: 6_000_000 });
  }, { critical: true });
  await s.step("Reverse ₦1,500,000 of it, with a reason", "Partly reversed; paid ₦2,500,000 (₦4,000,000 − ₦1,500,000), balance ₦7,500,000", async () => {
    await page.goto(payment);
    await link(page, "Reverse: the money never came").click();
    const reverse = form(page, "Reverse the payment");
    await expect(reverse.getByText("Up to ₦4,000,000.")).toBeVisible();
    await field(reverse, "Amount to reverse (NGN)").fill("1500000");
    await field(reverse, "Why is it being reversed?").fill("Part of the transfer was recalled by the bank");
    await button(reverse, "Reverse the payment").click();
    await expect(headerText(page, "Partly reversed")).toBeVisible();
    await expect(region(page, "History")).toContainText("Reversed ₦1,500,000");
    return expectFigures(page, salePath, "On track", { Paid: 2_500_000, Balance: 7_500_000 });
  });
  await s.step("Reverse the rest, ₦2,500,000, with a reason", "The form offers up to ₦2,500,000; Reversed; paid ₦0, balance ₦10,000,000; nothing left to reverse", async () => {
    await page.goto(payment);
    await link(page, "Reverse: the money never came").click();
    const reverse = form(page, "Reverse the payment");
    await expect(reverse.getByText("Up to ₦2,500,000.")).toBeVisible();
    await expect(field(reverse, "Amount to reverse (NGN)")).toHaveValue("2500000");
    await field(reverse, "Why is it being reversed?").fill("The rest bounced too");
    await button(reverse, "Reverse the payment").click();
    await expect(headerText(page, "Reversed")).toBeVisible();
    await expect(region(page, "History")).toContainText("Reversed ₦2,500,000");
    await expect(link(page, "Reverse: the money never came")).toHaveCount(0);
    return expectFigures(page, salePath, "On track", { Paid: 0, Balance: PRICE });
  });
  await owner.context.close();
});

// ── 47. Two partial refunds, then one over the limit ────────────────────────

test("47. Partial refunds", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "47", "Two partial refunds on one payment, then a third over the limit refused", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;
  let estate: IQaEstate = { name: "", units: [] };
  let salePath = "";
  let payment = "";
  const refund = async (amount: number, reason: string, n: number) => {
    await page.goto(payment);
    await link(page, "Refund: pay money back").click();
    const refundForm = form(page, "Refund money");
    await field(refundForm, "Amount to refund (NGN)").fill(String(amount));
    await field(refundForm, "Payout reference").fill(`QA-PAYOUT-${P}-${ID}-${n}`);
    await field(refundForm, "Why is it being refunded?").fill(reason);
    await button(refundForm, "Record the refund").click();
    return refundForm;
  };

  await s.step("Sign in as the owner and set up a QA estate", "Dashboard; the estate exists", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    estate = await qaEstate(owner, `Refund ${P}`, 1);
    return estate.name;
  }, { critical: true });
  await s.step("A ₦10,000,000 sale; ₦4,000,000 confirmed", "Paid ₦4,000,000, balance ₦6,000,000", async () => {
    ({ salePath } = await qaSale(page, estate, `QA Partial Refund ${P} ${ID}`));
    payment = await recordOnSale(page, salePath, 4_000_000);
    await confirmHere(page);
    return expectFigures(page, salePath, "On track", { Paid: 4_000_000, Balance: 6_000_000 });
  }, { critical: true });
  await s.step("Refund ₦1,000,000 (no credit, so from instalments)", "Partly refunded; paid ₦3,000,000, balance ₦7,000,000", async () => {
    await refund(1_000_000, "Buyer asked for part back", 1);
    await expect(page).toHaveURL(new RegExp(`${payment}$`));
    await expect(headerText(page, "Partly refunded")).toBeVisible();
    await expect(region(page, "History")).toContainText("Refunded ₦1,000,000");
    return expectFigures(page, salePath, "On track", { Paid: 3_000_000, Balance: 7_000_000 });
  });
  await s.step("Refund ₦1,500,000 more", "Paid ₦1,500,000 (₦4,000,000 − ₦2,500,000), balance ₦8,500,000", async () => {
    await refund(1_500_000, "Second part back", 2);
    await expect(page).toHaveURL(new RegExp(`${payment}$`));
    await expect(region(page, "History")).toContainText("Refunded ₦1,500,000");
    return expectFigures(page, salePath, "On track", { Paid: 1_500_000, Balance: 8_500_000 });
  });
  await s.step(
    "A third refund of ₦2,000,000: more than the ₦1,500,000 left",
    "Refused: That is more than can be refunded from this payment.; nothing changes (two refunds; paid ₦1,500,000, balance ₦8,500,000)",
    async () => {
      const refundForm = await refund(2_000_000, "Third part back", 3);
      await expect(messageWith(refundForm, "That is more than can be refunded from this payment.")).toBeVisible();
      await expect(refundForm.getByText("Up to ₦1,500,000 in all.")).toBeVisible();
      await page.goto(payment);
      await expect(region(page, "History").getByText(/^Refunded /)).toHaveCount(2);
      return expectFigures(page, salePath, "On track", { Paid: 1_500_000, Balance: 8_500_000 });
    }
  );
  await owner.context.close();
});

// ── 48. Money moved between two instalments (Q28) ───────────────────────────

test("48. Move money between instalments", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "48", "Money moved by hand from one instalment to another, with a reason (Q28, Owner/Admin only)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const tunde = await newPerson(browser, testInfo);
  const { page } = owner;
  const P = testInfo.project.name;
  const buyer = `QA Move Money ${P} ${ID}`;
  let estate: IQaEstate = { name: "", units: [] };
  let salePath = "";
  let buyerPath = "";

  await s.step("Sign in the owner and Tunde; set up a QA estate", "Dashboards; the estate exists", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(tunde, REP1.email, REP1.firstName);
    estate = await qaEstate(owner, `Move ${P}`, 1);
    return estate.name;
  }, { critical: true });
  await s.step("A ₦10,000,000 sale; ₦3,000,000 confirmed", "Deposit ₦2,000,000 paid; instalment 1 ₦1,000,000 of ₦2,000,000; paid ₦3,000,000, balance ₦7,000,000", async () => {
    ({ salePath, buyerPath } = await qaSale(page, estate, buyer));
    await recordOnSale(page, salePath, 3_000_000);
    await confirmHere(page);
    const figures = await expectFigures(page, salePath, "On track", { Paid: 3_000_000, Balance: 7_000_000 });
    await expect(scheduleRow(page, 1)).toContainText("₦1,000,000 of ₦2,000,000 paid");
    return figures;
  }, { critical: true });
  await s.step("Try to move ₦1,500,000 from the deposit to instalment 1", "Refused: That is more than the second instalment still owes. (it owes ₦1,000,000)", async () => {
    await page.goto(salePath);
    await link(page, "Move money between instalments").click();
    const move = form(page, "Move money between instalments");
    await field(move, "Move money from").selectOption({ label: "Deposit · ₦2,000,000 paid" });
    await field(move, "Move it to").selectOption({ label: "Instalment 1 · ₦1,000,000 owed" });
    await field(move, "Amount to move (NGN)").fill("1500000");
    await field(move, "Why is the money being moved?").fill("Buyer wants instalment 1 settled first");
    await button(move, "Move the money").click();
    await expect(messageWith(move, "That is more than the second instalment still owes.")).toBeVisible();
  });
  await s.step("Move ₦500,000 instead", "Deposit ₦1,500,000 of ₦2,000,000; instalment 1 ₦1,500,000 of ₦2,000,000; paid ₦3,000,000 and balance ₦7,000,000 unchanged", async () => {
    const move = form(page, "Move money between instalments");
    await field(move, "Amount to move (NGN)").fill("500000");
    await button(move, "Move the money").click();
    await expect(page).toHaveURL(new RegExp(`${salePath}$`));
    await expect(scheduleRow(page, 0)).toContainText("₦1,500,000 of ₦2,000,000 paid");
    await expect(scheduleRow(page, 1)).toContainText("₦1,500,000 of ₦2,000,000 paid");
    return expectFigures(page, salePath, "On track", { Paid: 3_000_000, Balance: 7_000_000 });
  });
  await s.step("The buyer's timeline", "₦500,000 moved from deposit to instalment 1, with the reason", async () => {
    await page.goto(buyerPath);
    await expect(region(page, "Timeline")).toContainText("₦500,000 moved from deposit to instalment 1");
    await expect(region(page, "Timeline")).toContainText("Reason: Buyer wants instalment 1 settled first");
  });
  await s.step("Attack: Tunde moves money on the sale through the API", "403 (Owner/Admin only); nothing moves", async () => {
    const detail = await (await apiAs(owner).get(`/sales/${idOf(salePath)}`)).json();
    const rows = detail.data.sale.instalments as { id: string; sequence: number }[];
    const res = await postAs(tunde, `/sales/${idOf(salePath)}/reallocate`, {
      fromInstalmentId: rows[0].id,
      toInstalmentId: rows[1].id,
      amountMinor: 100_000 * NAIRA,
      reason: "Rep trying to move money",
    });
    expect(res.status()).toBe(403);
    await page.goto(salePath);
    await expect(scheduleRow(page, 0)).toContainText("₦1,500,000 of ₦2,000,000 paid");
    return `Status ${res.status()}.`;
  });
  await s.shot(page, "move-money");
  await owner.context.close();
  await tunde.context.close();
});

// UI-M Part 2 (6 December 2026): the FAB, one Record a sale, card
// descriptions, placeholders, the split auth pages, the new logo, global
// search, step-by-step sign-in and keyboard-only use. Reads seeded data and
// changes only a QA buyer (its stage), never money.
test("49. UI-M Part 2", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "49", "UI-M Part 2: FAB, cards, placeholders, auth pages, logo, search, sign-in, keyboard", PHASE);
  const phone = isPhone(testInfo);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  // Presses Tab until the focused element matches, as a keyboard user would.
  const tabTo = async (target: Page, selector: string, limit = 80) => {
    for (let press = 0; press < limit; press += 1) {
      await target.keyboard.press("Tab");
      if (await target.evaluate((sel) => Boolean(document.activeElement?.matches(sel)), selector)) return press + 1;
    }
    throw new Error(`Tab never reached ${selector}`);
  };

  await s.step("Sign in as the owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });

  await s.step("A card says what it counts", "Buyers by stage: 'Every buyer in the company, by the stage they're at now.'; Collected this month says confirmed payments, less reversals", async () => {
    await expect(page.getByText("Every buyer in the company, by the stage they're at now.")).toBeVisible();
    await expect(page.getByText(/^Confirmed payments paid on or after .+, less anything reversed\.$/).first()).toBeVisible();
  });

  await s.step(
    phone ? "The FAB collapses on scroll and nothing is hidden under it" : "Add buyer is a header button (no FAB on a desktop)",
    phone ? "Extended at the top; icon only (still named Add buyer) after scrolling down; extended again at the top; no text under it at the end of the list" : "One Add buyer button in the header; no FAB",
    async () => {
      await navTo(page, "Buyers");
      await expect(heading1(page, "Buyers")).toBeVisible();
      const fab = page.getByTestId("fab").filter({ visible: true });
      if (!phone) {
        await expect(fab).toHaveCount(0);
        await expect(link(page, "Add buyer")).toBeVisible();
        return;
      }
      await expect(fab).toHaveAttribute("aria-label", "Add buyer");
      await expect(fab).not.toHaveAttribute("data-collapsed", /.*/);
      await page.mouse.wheel(0, 600);
      await expect(fab).toHaveAttribute("data-collapsed", "true");
      await expect(page.getByRole("link", { name: "Add buyer" }).filter({ visible: true })).toHaveCount(1);
      // The wheel scrolls smoothly: going to the top before it ends lets it
      // carry the page down again (seen once, at 49 px, late in a full run).
      await settledScroll(page);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await expect(fab).not.toHaveAttribute("data-collapsed", /.*/);
      const under = await textUnderFab(page);
      expect(under, under.join("; ")).toEqual([]);
      return "Collapsed on scroll, expanded at the top, nothing under it at the end of the list.";
    }
  );

  await s.step("One Record a sale on a buyer page", "Rita Ugo (no sale): exactly one Record a sale, and none in the Stage card", async () => {
    await openBuyer(page, "Rita Ugo");
    await expect(page.getByRole("link", { name: "Record a sale" }).filter({ visible: true })).toHaveCount(1);
    await expect(region(page, "Stage").getByRole("link", { name: "Record a sale" })).toHaveCount(0);
  });

  await s.step("Placeholders, with labels still visible", "Add a buyer: Full name 'e.g. Amaka Okafor', phone 'e.g. 0803 555 0100' (the market's example); every field's label visible; examples at 4.5:1", async () => {
    await page.goto("/buyers/new");
    await expect(field(page, "Full name")).toHaveAttribute("placeholder", "e.g. Amaka Okafor");
    await expect(field(page, "Phone number")).toHaveAttribute("placeholder", "e.g. 0803 555 0100");
    await field(page, "Full name").fill("Typed");
    await expect(page.locator("label").filter({ hasText: "Full name" }).filter({ visible: true })).toBeVisible();
    const problems = await fieldPlaceholders(page);
    expect(problems, problems.join("; ")).toEqual([]);
  });

  await s.step("The new logo and favicon", "Header logo is the new Estapath logo; favicon.ico and icon.svg are served", async () => {
    await page.goto("/dashboard");
    const logo = page.locator("header").getByRole("link", { name: "Estapath" }).filter({ visible: true }).first();
    await expect(logo.locator("img").filter({ visible: true }).first()).toHaveAttribute("src", /\/assets\/brand\/estapath-(logo|symbol)\.svg$/);
    const ico = await page.request.get("/favicon.ico");
    expect(ico.status()).toBe(200);
    const svg = await page.request.get("/icon.svg");
    expect(svg.status()).toBe(200);
    expect(svg.headers()["content-type"]).toContain("image/svg+xml");
    return `favicon.ico ${ico.status()}, icon.svg ${svg.status()}.`;
  });

  const openSearch = async (who: Page) => {
    if (phone) {
      await who.getByRole("button", { name: "Search buyers, sales and payments" }).click();
      return who.getByRole("dialog", { name: "Search" });
    }
    return who.getByRole("search").filter({ visible: true }).first();
  };
  const closeSearch = async (who: Page) => {
    if (phone) await who.keyboard.press("Escape");
    else await who.getByRole("search").filter({ visible: true }).getByRole("searchbox").fill("");
  };

  await s.step("Global search finds a buyer, a sale and a payment", "'Bola Adebayo': her buyer page, sale A-9 and the SEED-ONTIME payments", async () => {
    const search = await openSearch(page);
    await search.getByRole("searchbox").fill("Bola Adebayo");
    await expect(search.getByRole("region", { name: "Buyers" }).getByRole("link", { name: /Bola Adebayo/ })).toBeVisible();
    await expect(search.getByRole("region", { name: "Sales" }).getByRole("link", { name: /A-9/ })).toBeVisible();
    await expect(search.getByRole("region", { name: "Payments" }).getByRole("link", { name: /SEED-ONTIME-1/ })).toBeVisible();
    await closeSearch(page);
  });

  const tunde = await newPerson(browser, testInfo);
  await s.step("A rep doesn't find another rep's buyer", "Tunde searching 'Folake Adeyemi' (Ngozi's buyer), by name and by phone: nothing", async () => {
    await signInAs(tunde, REP1.email, REP1.firstName);
    const search = await openSearch(tunde.page);
    for (const q of ["Folake Adeyemi", "0806 410 0003"]) {
      await search.getByRole("searchbox").fill(q);
      await expect(search.getByText(`Nothing matches “${q}”.`)).toBeVisible();
    }
    await search.getByRole("searchbox").fill("Bola");
    await expect(search.getByRole("link", { name: /Bola Adebayo/ }).first()).toBeVisible();
    return "Nothing for Folake; his own buyer Bola found.";
  });
  await tunde.context.close();

  const other = await newPerson(browser, testInfo);
  await s.step("Another company finds nothing", "Second Homes' owner searching Bola, A-9, SEED-ONTIME and her phone: nothing", async () => {
    await signInAs(other, SEEDED.owner2, "Ibrahim");
    const search = await openSearch(other.page);
    for (const q of ["Bola", "A-9", "SEED-ONTIME", "0806 410 0021"]) {
      await search.getByRole("searchbox").fill(q);
      await expect(search.getByText(`Nothing matches “${q}”.`)).toBeVisible();
    }
  });
  await other.context.close();

  const visitor = await newPerson(browser, testInfo);
  const v = visitor.page;
  await s.step(
    phone ? "Sign-in on a phone: the logo above the form, no brand panel" : "Sign-in on a desktop: the split screen",
    phone ? "Logo above the form; the green panel hidden" : "Green panel with the logo, headline and three value points beside the form",
    async () => {
      await v.goto("/sign-in");
      const panel = v.locator("aside").filter({ hasText: "Find more buyers" });
      if (phone) {
        await expect(panel).toBeHidden();
        await expect(v.getByRole("main").getByRole("link", { name: "Estapath" }).filter({ visible: true })).toBeVisible();
      } else {
        await expect(panel).toBeVisible();
        await expect(panel.getByRole("list").getByRole("listitem")).toHaveCount(3);
      }
    }
  );
  await s.shot(v, "auth-split");

  await s.step("Step-by-step sign-in: an unknown email reaches the password step", "No request is sent on Continue; the password step shows the email; signing in says only 'Email or password is incorrect.'", async () => {
    const unknown = `qa+nobody-${testInfo.project.name}-${ID}@example.com`;
    const calls: string[] = [];
    const listen = (request: Request) => request.url().includes("/api/v1/") && calls.push(request.url());
    v.on("request", listen);
    await field(v, "Email").fill(unknown);
    await button(v, "Continue").click();
    await expect(v.getByTestId("sign-in-email")).toHaveText(unknown);
    v.off("request", listen);
    expect(calls, calls.join(", ")).toEqual([]);
    await field(v, "Password").fill("Wrong!Passw0rd-1");
    await button(v, "Sign in").click();
    await expect(alert(v)).toHaveText("Email or password is incorrect.");
    return "Same message as for a wrong password on a real account.";
  });

  await s.step("A locked email behaves as before", "After 10 failed sign-ins: the password step as usual, then 'Too many sign-in attempts for this email. Please try again in 15 minutes.'", async () => {
    const locked = `qa+locked-${testInfo.project.name}-${ID}@example.com`;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const res = await visitor.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, {
        headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" },
        data: { email: locked, password: "Wrong!Passw0rd-1" },
      });
      // Refused each time (401); the last may already say locked (429).
      expect([401, 429]).toContain(res.status());
    }
    await button(v, "Use another email").click();
    await field(v, "Email").fill(locked);
    await button(v, "Continue").click();
    await field(v, "Password").fill("Wrong!Passw0rd-1");
    await button(v, "Sign in").click();
    await expect(alert(v)).toContainText(/^Too many sign-in attempts for this email\. Please try again in \d+ minutes?\.$/);
    return `Shown: "${await alert(v).innerText()}"`;
  });
  await visitor.context.close();

  await s.step(
    phone ? "Keyboard only: the bottom bar" : "Keyboard only: the menu",
    "Tab reaches Buyers in the menu; Enter opens the buyer list",
    async () => {
      await page.goto("/dashboard");
      await expect(heading1(page, greeting("Adaeze"))).toBeVisible();
      await page.locator("body").focus();
      const menu = phone ? "[data-nav-bar] a[href='/buyers']" : "nav a[href='/buyers']";
      const presses = await tabTo(page, menu);
      await page.keyboard.press("Enter");
      await expect(heading1(page, "Buyers")).toBeVisible();
      return `${presses} Tab presses.`;
    }
  );

  await s.step("Keyboard only: search", "Tab to search, type, Down arrow to the first result, Enter opens it", async () => {
    await page.goto("/dashboard");
    await expect(heading1(page, greeting("Adaeze"))).toBeVisible();
    await page.locator("body").focus();
    if (phone) {
      await tabTo(page, "button[aria-label='Search buyers, sales and payments']");
      await page.keyboard.press("Enter");
    } else {
      await tabTo(page, "input[type=search]");
    }
    await page.keyboard.type("SEED-PART-1");
    const result = page.getByRole("search").filter({ visible: true }).getByRole("link", { name: /SEED-PART-1/ });
    await expect(result).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(result).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  });

  await s.step("Keyboard only: the snackbar", "A QA buyer moved to Contacted; Tab reaches Undo in the snackbar; Enter moves them back to Enquiry", async () => {
    await addBuyer(page, `QA Keys ${testInfo.project.name} ${ID}`);
    const stage = region(page, "Stage");
    await field(stage, "Move to").selectOption({ label: "Contacted" });
    await button(stage, "Move").focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("snackbar")).toContainText("Moved to Contacted.");
    await tabTo(page, "[data-testid=snackbar] button");
    await expect(page.getByTestId("snackbar").getByRole("button", { name: "Undo" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("snackbar")).toContainText("Moved back to Enquiry.");
    await expect(headerText(page, "Enquiry")).toBeVisible();
  });
  await s.shot(page, "keyboard");
  await owner.context.close();
});
