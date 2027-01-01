import crypto from "crypto";
import { expect, Locator, Page, TestInfo } from "@playwright/test";
import { alert, greeting, homeAddress, lookAroundFirst, navTo, NEW_PASSWORD, nextEmail, notice, openMainAction, Person, qaEmail, runId, seedPassword, SEEDED, skipTour } from "./support";
import { letters, readApi, shown } from "./today";

// What an Owner and a rep do in the office, shared by the walkthroughs of
// phases 7 and 7b: signing in, inviting a rep, a buyer, a sale, a payment,
// and reading every figure on Performance.

// This run's own mark on every record it makes.
export const ID = runId();
export const NAIRA = 100;
export const OWNER = { email: SEEDED.owner, password: seedPassword, firstName: "Adaeze", isRep: false };
export const OTHER = { email: SEEDED.owner2, password: seedPassword, firstName: "Ibrahim", isRep: false };
export type Who = typeof OWNER;
export interface QaRep extends Who {
  id: string;
  lastName: string;
}

// ── What a user does ────────────────────────────────────────────────────────

export const field = (scope: Page | Locator, label: string | RegExp) => scope.getByLabel(label, { exact: typeof label === "string" }).filter(shown).first();
export const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter(shown).first();
export const link = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("link", { name }).filter(shown).first();
export const region = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("region", { name }).filter(shown).first();
export const form = (page: Page, name: string) => page.getByRole("form", { name }).filter(shown).first();
export const heading1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).filter(shown).first();
export const headerText = (page: Page, text: string) => page.locator("header").getByText(text, { exact: true }).filter(shown).first();
export const seeText = (scope: Page | Locator, text: string | RegExp) => expect(scope.getByText(text).filter(shown).first()).toBeVisible();
export const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;
// The dropdown; the box around it has the same name.
export const dates = (page: Page) => page.getByRole("combobox", { name: "Dates" }).filter(shown).first();
export const addMonth = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, last))).toISOString().slice(0, 10);
};
let phoneCounter = Date.now() % 8_000_000;
export const nextPhone = () => `0809${String(1_000_000 + (++phoneCounter % 8_999_999)).padStart(7, "0")}`;

export const signInAs = async (person: Person, who: Who) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(who.email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(who.password());
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(homeAddress(who.isRep), { timeout: 60_000 }).catch(async (error: Error) => {
    const said = await alert(page).innerText({ timeout: 1_000 }).catch(() => "no message");
    throw new Error(`Still on sign-in (${said}): ${error.message.split("\n")[0]}`);
  });
  await expect(heading1(page, greeting(who.firstName))).toBeVisible();
};

// The Owner invites a QA rep from Team; the rep joins from the emailed link.
export const joinAsRep = async (owner: Person, rep: Person, firstName: string, testInfo: TestInfo): Promise<QaRep> => {
  const email = qaEmail(`figures-${firstName.toLowerCase()}`, testInfo.project.name, `${ID}${letters().toLowerCase()}`);
  const lastName = letters();
  await navTo(owner.page, "Team");
  await field(owner.page, "Email").fill(email);
  await field(owner.page, "First name (optional)").fill(firstName);
  await button(owner.page, "Send invitation").click();
  await expect(notice(owner.page)).toContainText(`Invitation sent to ${email}.`);
  const { link: invited } = await nextEmail(email, 0);
  await rep.page.goto(invited!);
  await field(rep.page, "Last name").fill(lastName);
  await field(rep.page, "Password").fill(NEW_PASSWORD);
  await field(rep.page, "Confirm password").fill(NEW_PASSWORD);
  await button(rep.page, "Join team").click();
  await expect(rep.page).toHaveURL(homeAddress(true), { timeout: 60_000 });
  await skipTour(rep.page);
  const { user } = await readApi(rep.context.request, "/auth/me");
  return { email, password: () => NEW_PASSWORD, firstName, lastName, isRep: true, id: user.id };
};

// A person signs up a new company, with nothing in it.
export const newCompany = async (page: Page, name: string, email: string) => {
  await page.goto("/sign-up");
  await expect(button(page, "Create account")).toBeEnabled();
  await field(page, "Company name").fill(name);
  await field(page, "First name").fill("Ada");
  await field(page, "Last name").fill("Walker");
  await field(page, "Work email").fill(email);
  await field(page, "Password").fill(NEW_PASSWORD);
  await field(page, "Confirm password").fill(NEW_PASSWORD);
  await button(page, "Create account").click();
  await expect(page).toHaveURL(/\/verify-email/);
  await field(page, "Code").fill((await nextEmail(email, 0)).code!);
  await button(page, "Verify email").click();
  await lookAroundFirst(page);
  await expect(heading1(page, greeting("Ada"))).toBeVisible();
};

export const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await expect(heading1(page, "Add a buyer")).toBeVisible();
  await field(page, "Full name").fill(name);
  await field(page, "Phone number").fill(nextPhone());
  await field(page, "Where did they come from?").selectOption({ label: "Referral" });
  await button(page, "Add buyer").click();
  await expect(heading1(page, name)).toBeVisible();
  return new URL(page.url()).pathname;
};
export const assignTo = async (page: Page, rep: QaRep) => {
  const assignment = region(page, "Assigned to");
  await field(assignment, "Assign to").selectOption({ label: `${rep.firstName} ${rep.lastName}` });
  // The rep's name is in the list before it is saved, so wait for the answer.
  const saved = page.waitForResponse((res) => res.request().method() === "PATCH" && res.url().endsWith("/assignment"));
  await button(assignment, "Assign").click();
  expect((await saved).status()).toBe(200);
  await expect(assignment).toContainText(`${rep.firstName} ${rep.lastName}`);
};
export const moveStage = async (page: Page, to: string) => {
  const stage = region(page, "Stage");
  await field(stage, "Move to").selectOption({ label: to });
  await button(stage, "Move").click();
  await expect(headerText(page, to)).toBeVisible();
  await expect(page.getByText(`Moved to ${to}.`).first()).toBeVisible();
};
export const recordSale = async (page: Page, estate: string, unit: string, price: number, today: string) => {
  await openMainAction(page, "Record a sale");
  const sale = form(page, "Record a sale");
  await field(sale, "Estate").selectOption({ label: estate });
  await field(sale, "Unit").selectOption({ label: `${unit} · ${naira(price)}` });
  await field(sale, "How they pay").selectOption({ label: "Plan: QA 4 months" });
  await field(sale, "Sale date").fill(today);
  await field(sale, "First instalment due").fill(addMonth(today));
  await button(sale, "Show the schedule").click();
  await expect(region(sale, "The schedule").getByRole("listitem")).toHaveCount(6);
  await button(sale, "Save the sale").click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  await expect(heading1(page, `Unit ${unit}`)).toBeVisible();
  return new URL(page.url()).pathname;
};
export const recordPayment = async (page: Page, salePath: string, amount: number, paidOn?: string, { receipt, sender = "QA Sender" }: { receipt?: { name: string; mimeType: string; buffer: Buffer }; sender?: string } = {}) => {
  await page.goto(salePath);
  await link(region(page, "Payments"), "Record a payment").click();
  const payment = form(page, "Record a payment");
  await field(payment, "Amount (NGN)").fill(String(amount));
  if (paidOn) await field(payment, "Date paid").fill(paidOn);
  await field(payment, "How it was paid").selectOption({ label: "Bank transfer" });
  await field(payment, "Reference (optional)").fill(`QA ${ID} ${crypto.randomBytes(3).toString("hex")}`);
  await field(payment, "Sender's name (optional)").fill(sender);
  if (receipt) {
    await field(payment, "Receipt (optional)").setInputFiles(receipt);
    await expect(payment.getByText(`Receipt added: ${receipt.name}`)).toBeVisible({ timeout: 90_000 });
  }
  await button(payment, "Save the payment").click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(headerText(page, "Waiting to be verified")).toBeVisible();
  return new URL(page.url()).pathname;
};
export const confirmHere = async (page: Page) => {
  await button(page, "Confirm").click();
  await expect(page.getByRole("status").filter({ hasText: "Payment confirmed." }).filter(shown).first()).toBeVisible();
};
export const saleFigure = async (page: Page, salePath: string, label: string) => {
  if (new URL(page.url()).pathname !== salePath) await page.goto(salePath);
  return amountIn(await region(page, "Where it stands").getByText(label, { exact: true }).locator("..").innerText());
};

// ── Reading Performance ─────────────────────────────────────────────────────

export const card = (page: Page, metric: string) => page.locator(`[data-metric="${metric}"]`).filter(shown);
export const amountIn = (text: string) => Number((/₦([\d,]+(?:\.\d+)?)/.exec(text)?.[1] ?? "").replace(/,/g, "") || NaN);
export const open = async (page: Page, section: string, query = "") => {
  await page.goto(`/performance?section=${section}${query}`);
  await expect(page.locator("[data-metric], table, dl, h2").filter(shown).first()).toBeVisible();
  await expect(page.getByText("Adding up your figures…").filter(shown)).toHaveCount(0);
};

/**
 * Every figure on Sales and Collections, as the screen writes them. A card
 * that isn't there (no refunds, nothing waiting) is 0, as the screen means.
 */
export type Figures = Record<string, number>;
export const FIGURES = {
  sales: ["enquiries", "qualified", "inspections_booked", "inspections_completed", "purchases", "sales_value", "overdue_follow_ups"],
  collections: ["collected", "refunded", "outstanding", "overdue", "overdue_buyers", "waiting_to_be_verified"],
};
export const readFigures = async (page: Page, query = ""): Promise<Figures> => {
  const figures: Figures = {};
  for (const [section, metrics] of Object.entries(FIGURES)) {
    await open(page, section, query);
    await expect(card(page, section === "sales" ? "overdue_follow_ups" : "collected")).toBeVisible();
    for (const metric of metrics) {
      const number = card(page, metric).locator("a.tabular-nums, p.tabular-nums");
      figures[metric] = (await number.count()) ? Number((await number.innerText()).replace(/[^\d.]/g, "")) : 0;
    }
  }
  return figures;
};
// The figures named moved by these amounts, and not one of the others did.
export const expectMoved = async (page: Page, before: Figures, by: Partial<Figures>, query = "") => {
  const after = await readFigures(page, query);
  const moved = Object.fromEntries(Object.keys(before).flatMap((key) => (after[key] === before[key] ? [] : [[key, Math.round((after[key] - before[key]) * 100) / 100]])));
  expect(moved).toEqual(by);
  return after;
};
export const said = (by: Figures) => Object.entries(by).map(([key, amount]) => `${key.replace(/_/g, " ")} ${amount > 0 ? "+" : "−"}${Math.abs(amount).toLocaleString("en")}`).join(", ");
export const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
