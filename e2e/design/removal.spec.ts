import { Browser, expect, Page, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { DESIGN } from "./design.config";
import { noChecks, shotOf } from "./shot";
import { dropReadsAtEnd } from "../helpers";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { lagosDay, letters, qaRecords, readApi, sheet, shown } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

dropReadsAtEnd(test);

// Phase 8.1 (doc 18 §E): removing a buyer's personal details, what is left of
// them, Settings' "Removed buyers" and the locked record; the page nobody can
// find; and the two chat screens' neighbours that changed. QA records only.
//
//   DESIGN_SET=8.1 DESIGN_SHOTS=after npm run design:shots

const checks = noChecks();
const take = shotOf(checks);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, ...(typeof name === "string" && { exact: true }) }).filter(shown).first();
const see = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter(shown).first()).toBeVisible();
const sideways: Record<string, string[]> = {};

const visitor = async (browser: Browser, options: object) => {
  const context = await browser.newContext({ ...options, baseURL: WALKTHROUGH.appUrl });
  const page = await context.newPage();
  page.on("dialog", (dialog) => void dialog.accept());
  return { context, page };
};

test("Phase 8.1 screens", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const options = { viewport, isMobile, hasTouch, deviceScaleFactor };
  const shot = async (page: Page, name: string) => {
    await take(page, project, name);
    sideways[name] = (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) > 0 ? ["the page scrolls sideways"] : [];
  };

  const stranger = await visitor(browser, options);
  await stranger.page.goto("/nothing-here");
  await expect(stranger.page.getByRole("heading", { level: 1 }).filter(shown)).toBeVisible();
  await shot(stranger.page, "01-not-found-signed-out");
  await stranger.context.close();

  const { context, page } = await visitor(browser, options);
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await button(page, "Continue").click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
  await page.goto("/nothing-here");
  await expect(page.getByRole("heading", { level: 1 }).filter(shown)).toBeVisible();
  await shot(page, "02-not-found-signed-in");

  const { user } = await readApi(context.request, "/auth/me");
  const make = qaRecords(context.request, user.id);
  await make.estate(`Oluwadamilola Gardens Phase Two ${letters()}`, 2);
  const buyer = await make.owing("Oluwaseun Adebayo-Williams", { depositMinor: 200_000_000 });
  const pay = async (amountMinor: number) => {
    const { payment } = await make.write("post", "/payments", { saleId: buyer.saleId, amountMinor, paidAt: lagosDay(-3), method: "bank_transfer", senderName: "Adebayo-Williams Ventures", confirmDuplicate: true });
    await make.write("post", `/payments/${payment.id}/confirm`, {});
    return payment.id as string;
  };
  const paid = await pay(200_000_050);

  await page.goto(`/buyers/${buyer.id}`);
  await expect(page.getByRole("region", { name: "Remove this buyer" }).filter(shown)).toBeVisible();
  await shot(page, "03-buyer-with-remove");
  await page.goto(`/buyers/${buyer.id}/remove-details`);
  await see(page, "This can't be done yet");
  await shot(page, "04-still-owes");

  const { sale } = await readApi(context.request, `/sales/${buyer.saleId}`);
  await pay(sale.priceMinor - 200_000_050);
  const enquirer = await make.buyer("Chukwuemeka Nwosu-Okonkwo");
  await page.goto(`/buyers/${enquirer.id}/remove-details`);
  await see(page, "for good. We can't bring them back.");
  await shot(page, "05-never-paid");
  await page.getByLabel(`Type ${enquirer.name} to confirm`).fill("Somebody Else");
  await button(page, "Remove their details for good").click();
  await see(page, "That isn't the name on this buyer.");
  await shot(page, "06-wrong-name");
  await page.goto(`/buyers/${buyer.id}/remove-details`);
  await see(page, /^We keep the name, number and receipt photos locked until/);
  await shot(page, "07-paid-in-full");
  for (const one of [enquirer, buyer]) {
    await page.goto(`/buyers/${one.id}/remove-details`);
    await page.getByLabel(`Type ${one.name} to confirm`).fill(one.name);
    await button(page, "Remove their details for good").click();
    await see(page, "Their personal details were removed.");
  }

  await page.goto(`/sales/${buyer.saleId}`);
  await see(page, "Removed buyer");
  await shot(page, "08-their-sale");
  await page.goto(`/payments/${paid}`);
  await see(page, "Removed buyer");
  await shot(page, "09-their-payment");
  await make.write("post", `/payments/${paid}/reverse`, { amountMinor: 50_000_050, reason: "The bank took it back" });
  await page.goto(`/sales/${buyer.saleId}`);
  await see(page, "so there is nobody to message or call from here.");
  await shot(page, "10-owes-again");
  await page.goto("/collections");
  await expect(page.getByRole("heading", { level: 1 }).filter(shown)).toBeVisible();
  await shot(page, "11-collections");

  await page.goto("/settings/removed-buyers");
  await expect(page.getByRole("list", { name: "Details removed" }).filter(shown)).toBeVisible();
  await shot(page, "12-removed-buyers");
  await page.goto(`/settings/removed-buyers?buyer=${buyer.id}`);
  await button(page, /^Open the locked record/).click();
  await expect(sheet(page)).toBeVisible();
  await shot(page, "13-why-open-it");
  await sheet(page).getByLabel("Why do you need to open it?").fill("The bank took back a payment");
  await button(page, "Open it").click();
  await expect(sheet(page)).toContainText(buyer.name);
  await shot(page, "14-locked-record");
  await page.goto("/settings/activity");
  await expect(page.getByRole("list", { name: "Activity log" }).filter(shown)).toBeVisible();
  await shot(page, "15-activity-log");
  await context.close();

  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const all = { ...checks, sideways };
  const found = Object.fromEntries(Object.entries(all).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(all).map((check) => [check, {}])));
});
