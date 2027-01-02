import { Browser, expect, Page, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { DESIGN } from "./design.config";
import { noChecks, shotOf } from "./shot";
import { dropReadsAtEnd } from "../helpers";
import { NEW_PASSWORD, nextEmail, SEEDED, seedPassword } from "../walkthrough/support";
import { lagosDay, letters, qaRecords, readApi, shown } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

dropReadsAtEnd(test);

// Part 8.2 (doc 19): a new company's first hour. Signing up, the code, the
// password step, Google (with THE TEST GOOGLE SERVICE, never Google), setup,
// many plots and their prices, the checklist, the rep's tour and the staff
// console. Its own QA companies, with long names and large amounts.
//
//   DESIGN_SET=8.2/built DESIGN_SHOTS=after npm run design:shots
// needs the test Google service (RUNBOOK §21).

const checks = noChecks();
const take = shotOf(checks);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, ...(typeof name === "string" && { exact: true }) }).filter(shown).first();
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter(shown).first();
const see = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter(shown).first()).toBeVisible();
const title = (page: Page, name: string | RegExp) => expect(page.getByRole("heading", { level: 1, name }).filter(shown).first()).toBeVisible();
const sideways: Record<string, string[]> = {};
const ESTATE = "Oluwadamilola Gardens Phase Two, Ibeju-Lekki";

const visitor = async (browser: Browser, options: object) => {
  const context = await browser.newContext({ ...options, baseURL: WALKTHROUGH.appUrl });
  return { context, page: await context.newPage() };
};

test("Part 8.2 screens", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const options = { viewport, isMobile, hasTouch, deviceScaleFactor };
  const shot = async (page: Page, name: string) => {
    await take(page, project, name);
    sideways[name] = (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) > 0 ? ["the page scrolls sideways"] : [];
  };
  const company = `QA Adebayo-Williams & Sons Property Development ${letters()}`;
  const email = `qa+shots82-${project}-${letters().toLowerCase()}@example.com`;
  const signUp = async (page: Page, as: string, name: string) => {
    await page.goto("/sign-up");
    await expect(button(page, "Create account")).toBeEnabled();
    for (const [label, words] of [["Company name", name], ["First name", "Oluwadamilola"], ["Last name", "Adebayo-Williams"], ["Work email", as], ["Password", NEW_PASSWORD], ["Confirm password", NEW_PASSWORD]]) await field(page, label).fill(words);
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
  };
  const google = async (page: Page, who: { email: string; first?: string; last?: string }) => {
    await page.goto("/sign-in");
    await button(page, "Sign in with Google").click();
    await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill(who.email);
    if (who.first) await page.getByLabel("First name").fill(who.first);
    if (who.last) await page.getByLabel("Last name").fill(who.last);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/google$/);
  };

  // ── Signing in and up ──
  const { context, page } = await visitor(browser, options);
  await page.goto("/sign-in");
  await expect(button(page, "Sign in with Google")).toBeEnabled();
  await shot(page, "01-sign-in");
  await page.goto("/sign-up");
  await expect(button(page, "Sign up with Google")).toBeEnabled();
  await shot(page, "02-sign-up");

  const other = await visitor(browser, options);
  await signUp(page, email, company);
  await shot(page, "03-the-code");
  const { code } = await nextEmail(email, 0);
  await other.page.goto(`/verify-email?email=${encodeURIComponent(email)}`);
  await field(other.page, "Code").fill(code!);
  await button(other.page, "Verify email").click();
  await see(other.page, "Your email is confirmed.");
  await shot(other.page, "04-password-after-the-code");
  await button(other.page, "I didn't choose one, or I forgot it").click();
  await expect(field(other.page, "New password")).toBeVisible();
  await shot(other.page, "05-a-new-password");

  await google(other.page, { email: `qa+shots82g-${project}-${letters().toLowerCase()}@example.com`, first: "Oluwadamilola" });
  await see(other.page, "What Google can't tell us");
  await shot(other.page, "06-google-new-company");
  await google(other.page, { email: SEEDED.owner });
  await see(other.page, "You already have an Estapath account.");
  await shot(other.page, "07-google-password-once");
  await google(other.page, { email: SEEDED.rep });
  await see(other.page, "Google is for Owners and Admins.");
  await shot(other.page, "08-google-sales-rep");

  // ── Setting up ──
  await field(page, "Code").fill(code!);
  await button(page, "Verify email").click();
  await title(page, "Your first estate");
  await shot(page, "09-setup-estate");
  await field(page, "Estate name").fill(ESTATE);
  await button(page, "Save and go on").click();
  await title(page, "Its plots or houses");
  await shot(page, "10-setup-plots");
  await field(page, "Plot or house numbers").fill("A-01 to A-30");
  await field(page, "Size").fill("1250");
  await field(page, "Price (NGN)").fill("985000000");
  await see(page, /^30 plots: A-01 to A-30/);
  await shot(page, "11-setup-plots-read");
  await button(page, "Save 30 plots and go on").click();
  await title(page, "One way to pay");
  await field(page, "Deposit (%)").fill("30");
  await see(page, /^On ₦985,000,000: /);
  await shot(page, "12-setup-plan");
  await button(page, "Save and finish").click();
  await title(page, / is ready$/);
  await shot(page, "13-setup-ready");

  // ── The checklist, many plots and their prices ──
  await page.goto("/dashboard");
  await expect(page.getByRole("region", { name: "Setting up" }).filter(shown)).toBeVisible();
  await shot(page, "14-home-checklist");
  await button(page, "Show all").click();
  await shot(page, "15-home-checklist-all");
  const { estates } = await readApi(context.request, "/estates");
  const estate = `/estates/${estates[0].id}`;
  await page.goto(estate);
  await button(page, "Add many").click();
  await field(page, "Plot or house numbers").fill("1-20");
  await see(page, "“1-20” is read as 20 plots, 1 to 20.");
  await shot(page, "16-add-many");
  await page.goto(estate);
  await button(page, "Change prices").click();
  await field(page, "New price of each (NGN)").fill("1050000000");
  await see(page, "30 plots: ₦985,000,000 becomes ₦1,050,000,000");
  await shot(page, "17-change-prices");

  const { user } = await readApi(context.request, "/auth/me");
  const make = qaRecords(context.request, user.id);
  const buyer = await make.buyer("Oluwaseun Adebayo-Williams");
  await page.goto("/dashboard");
  await see(page, new RegExp(`For ${buyer.name}`));
  await shot(page, "18-home-next-is-the-sale");
  await make.write("post", "/payments", { amountMinor: 985_000_000_00, paidAt: lagosDay(), method: "bank_transfer", senderName: "Adebayo-Williams Ventures" });
  await page.goto("/dashboard");
  await expect(button(page, /^Setting up: 5 of 11/)).toBeVisible();
  await shot(page, "19-home-one-line");
  await page.goto("/settings/security");
  await expect(page.getByRole("region", { name: "Sign in with Google" }).filter(shown)).toBeVisible();
  await shot(page, "20-settings-google");

  // ── The rep's tour ──
  const invited = `qa+shots82r-${project}-${letters().toLowerCase()}@example.com`;
  await make.write("post", "/invitations", { email: invited, role: "sales_rep", firstName: "Oluwadamilola", permissions: ["record_payments"] });
  const rep = await visitor(browser, options);
  await rep.page.goto((await nextEmail(invited, 0)).link!);
  await field(rep.page, "Last name").fill("Adebayo-Williams");
  await field(rep.page, "Password").fill(NEW_PASSWORD);
  await field(rep.page, "Confirm password").fill(NEW_PASSWORD);
  await button(rep.page, "Join team").click();
  for (const [index, card] of ["Start with Today", "Everything about a buyer", "When a buyer pays", "On a group day"].entries()) {
    await expect(rep.page.getByRole("dialog").getByRole("heading", { name: card })).toBeVisible();
    await shot(rep.page, `21-tour-${index + 1}`);
    if (index < 3) await button(rep.page, "Next").click();
  }

  // ── The staff console ──
  const staff = await visitor(browser, options);
  await staff.page.goto("/platform-admin/login");
  await staff.page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await button(staff.page, "Continue").click();
  await field(staff.page, "Password").fill(seedPassword());
  await button(staff.page, "Sign in").click();
  await see(staff.page, company);
  await shot(staff.page, "22-staff-companies");
  await button(staff.page, `First hour of ${company}`).click();
  await see(staff.page, "First payment recorded");
  await shot(staff.page, "23-staff-first-hour");

  for (const one of [context, other.context, rep.context, staff.context]) await one.close();
  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const all = { ...checks, sideways };
  const found = Object.fromEntries(Object.entries(all).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(all).map((check) => [check, {}])));
});
