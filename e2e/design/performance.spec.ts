import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { Browser, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedChoices, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { saveShot } from "../shotFile";
import { lagosDay, letters, qaRecords, readApi, sheet, shown } from "../walkthrough/today";
import { apiAs, NEW_PASSWORD, nextEmail, SEEDED, seedPassword, skipTour } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Phase 7 (doc 16): Performance, My figures, the list behind a figure, the
// figures typed for an earlier month and the dashboard's card, in every state,
// with every design check (axe WCAG 2.1 A/AA, "e.g." placeholders, clipped
// figures; on a phone 48 px touch targets and nothing under the FAB). All must
// be 0. QA reps, buyers, sales and payments of its own; seeded money only read.
//
//   DESIGN_SET=7 DESIGN_SHOTS=after npm run design:shots

type Check = "axe" | "touchTargets" | "underFab" | "placeholders" | "clipped" | "sideways";
const checks: Record<Check, Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {}, sideways: {} };

const shot = async (page: Page, project: string, name: string, isLoading = false) => {
  await page.evaluate(() => document.fonts.ready);
  if (!isLoading) {
    await page.waitForLoadState("networkidle");
    await expect(page.getByTestId("skeleton").filter(shown)).toHaveCount(0);
  }
  const file = path.join(DESIGN.outDir, project, `${name}.webp`);
  const open = await sheet(page).count();
  if (open) {
    await page.waitForTimeout(400);
    await saveShot(await page.screenshot(), file);
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
    const hide = (visibility: string) => page.evaluate((value) => document.querySelectorAll<HTMLElement>('[data-nav-bar], [data-testid="fab"]').forEach((element) => (element.style.visibility = value)), visibility);
    if (project === "phone") await hide("hidden");
    await saveShot(await page.screenshot({ fullPage: true }), file);
    if (project === "phone") await hide("");
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = [...(await clippedFigures(page)), ...(await clippedChoices(page))];
  checks.sideways[name] = (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) > 0 ? ["the page scrolls sideways"] : [];
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    if (!open) checks.underFab[name] = await textUnderFab(page);
  }
};

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, ...(typeof name === "string" && { exact: true }) }).filter(shown).first();
const signIn = async (page: Page, email: string, password: string) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/(today|dashboard)/, { timeout: 60_000 });
};
const personOf = async (browser: Browser, options: object) => {
  const context = await browser.newContext({ ...options, baseURL: WALKTHROUGH.appUrl });
  return { context, page: await context.newPage() };
};
// The page with its figures (or its words for none) on it.
const see = async (page: Page, address: string, text?: string | RegExp) => {
  await page.goto(address);
  await expect(page.getByText(/Adding up your figures…|Finding the records…|Finding what was typed…/).filter(shown)).toHaveCount(0);
  if (text) await expect(page.getByText(text).filter(shown).first()).toBeVisible();
};

test("Phase 7 screens", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const options = { viewport, isMobile, hasTouch, deviceScaleFactor };
  const owner = await personOf(browser, options);
  const { page } = owner;
  await signIn(page, SEEDED.owner, seedPassword());

  // Two QA reps; the first has buyers, a sale with money in, and one moved away.
  const join = async (firstName: string) => {
    const person = await personOf(browser, options);
    const email = `qa+shots7-${project}-${letters().toLowerCase()}@example.com`;
    expect((await apiAs(owner).write("post", "/invitations", { email, role: "sales_rep", firstName })).status()).toBe(201);
    await person.page.goto((await nextEmail(email, 0)).link!);
    await person.page.getByLabel("Last name").fill("Adebayo-Williams");
    await person.page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
    await person.page.getByLabel("Confirm password").fill(NEW_PASSWORD);
    await person.page.getByRole("button", { name: "Join team" }).click();
    await expect(person.page).toHaveURL(/\/today$/, { timeout: 60_000 });
    await skipTour(person.page);
    return { ...person, id: (await readApi(person.context.request, "/auth/me")).user.id as string };
  };
  const [rep, other] = [await join("Oluwadamilola"), await join("Bayo")];
  await see(rep.page, "/performance", "Nothing in these dates yet");
  await shot(rep.page, project, "01-my-figures-first-day");

  const make = qaRecords(owner.context.request, rep.id);
  await make.estate(`shots7 ${project} ${letters()}`, 3);
  await make.buyer("Amaka");
  const [paid, moved] = [await make.owing("Emeka"), await make.owing("Grace")];
  for (const buyer of [paid, moved]) {
    const { payment } = await make.write("post", "/payments", { amountMinor: 75_000_000, paidAt: lagosDay(), method: "bank_transfer", saleId: buyer.saleId });
    await make.write("post", `/payments/${payment.id}/confirm`, {});
  }
  await make.write("post", "/payments", { amountMinor: 10_000_000, paidAt: lagosDay(), method: "cash", saleId: paid.saleId });
  await make.write("patch", `/buyers/${moved.id}/assignment`, { assignedUserId: other.id });

  // ── A rep's own figures ──
  await see(rep.page, "/performance");
  await shot(rep.page, project, "02-my-figures-sales");
  await see(rep.page, "/performance?section=collections", "Money follows the buyer's rep today.");
  await shot(rep.page, project, "03-my-figures-collections");
  await see(rep.page, "/performance/list?metric=purchases", "A buyer now with another rep");
  await shot(rep.page, project, "04-list-with-a-moved-buyer");
  await see(rep.page, `/performance?person=${other.id}`);
  await expect(rep.page.getByRole("alert").filter({ hasText: /./ }).filter(shown)).toBeVisible();
  await shot(rep.page, project, "05-not-your-figures");

  // ── The Owner's ──
  await see(page, "/dashboard");
  await shot(page, project, "06-dashboard");
  await see(page, "/performance");
  await shot(page, project, "07-sales");
  await button(page, "What does Qualified buyers mean?").click();
  await shot(page, project, "08-what-a-figure-means");
  await button(sheet(page) as never, "Close").click();
  await page.getByRole("combobox", { name: "Dates" }).filter(shown).selectOption({ label: "Choose dates" });
  await page.getByLabel("First day").filter(shown).fill(lagosDay());
  await page.getByLabel("Last day").filter(shown).fill(lagosDay(-3));
  await button(page, "Show these dates").click();
  await expect(page.getByRole("alert").filter({ hasText: "after the last" }).filter(shown)).toBeVisible();
  await shot(page, project, "09-choose-dates");
  await see(page, "/performance?from=2024-01-01&to=2024-01-31", "Nothing in these dates yet");
  await shot(page, project, "10-nothing-in-these-dates");
  await see(page, "/performance?from=2026-02-31&to=2026-03-01", /real date/);
  await shot(page, project, "11-not-a-real-date");
  await see(page, "/performance?section=collections", "Owed today");
  await shot(page, project, "12-collections");
  await see(page, "/performance?section=reps");
  await shot(page, project, "13-reps");
  await see(page, `/performance?section=sales&person=${rep.id}`, /^Showing /);
  await shot(page, project, "14-one-person");
  await see(page, "/performance?section=sources");
  await shot(page, project, "15-sources");
  await make.write("post", `/buyers/${paid.id}/message-drafts`, { purpose: "follow_up", language: "en" });
  await see(page, "/performance?section=ai", "still waiting");
  await shot(page, project, "16-ai");
  await see(page, "/performance?section=ai&from=2024-01-01&to=2024-01-31", "When the AI reads a receipt");
  await shot(page, project, "17-ai-nothing-yet");
  await see(page, "/performance/list?metric=enquiries");
  await shot(page, project, "18-list-enquiries");
  await see(page, "/performance/list?metric=outstanding");
  await shot(page, project, "19-list-outstanding");
  await see(page, "/performance/list?metric=enquiries&from=2024-01-01&to=2024-01-31");
  await shot(page, project, "20-list-empty");

  // ── A month from before Estapath, for the QA rep ──
  const { lastMonth } = await readApi(owner.context.request, `/metrics/baselines?userId=${rep.id}`);
  const answers = "**/api/v1/metrics/baselines*";
  await page.route(answers, () => undefined);
  await page.goto("/performance/earlier");
  await expect(page.getByTestId("skeleton").filter(shown).first()).toBeVisible();
  await shot(page, project, "21-earlier-loading", true);
  await page.unroute(answers);
  await page.route(answers, (route) => route.fulfill({ status: 503, json: { message: "error", description: "Unavailable" } }));
  await page.goto("/performance/earlier");
  await expect(button(page, "Try again")).toBeVisible();
  await shot(page, project, "22-earlier-not-read");
  await page.unroute(answers);
  await see(page, `/performance/earlier?person=${rep.id}`);
  await expect(page.getByLabel("Enquiries", { exact: true }).filter(shown)).toBeVisible();
  await shot(page, project, "23-earlier-form");
  await page.getByLabel("Enquiries", { exact: true }).filter(shown).fill("many");
  await button(page, "Save these figures").click();
  await expect(page.getByRole("alert").filter({ hasText: "type a whole number" }).filter(shown)).toBeVisible();
  await shot(page, project, "24-earlier-refused");
  await see(page, `/performance/earlier?month=${lagosDay().slice(0, 7)}`, /^Estapath already has/);
  await shot(page, project, "25-earlier-a-month-we-have");
  const res = await owner.context.request.put(`${WALKTHROUGH.apiUrl}/api/v1/metrics/baselines/${lastMonth}`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Idempotency-Key": crypto.randomUUID() },
    data: { version: 0, userId: rep.id, metrics: { enquiries: 24, collectionsMinor: 400_000_000, outstandingMinor: 900_000_000 } },
  });
  expect(res.ok(), await res.text()).toBe(true);
  await see(page, `/performance?section=sales&person=${rep.id}`);
  await shot(page, project, "26-compared-sales");
  await see(page, `/performance?section=collections&person=${rep.id}`);
  await shot(page, project, "27-compared-collections");
  await page.goto("/settings/activity");
  await expect(page.getByText(/Typed figures for/).filter(shown).first()).toBeVisible();
  await shot(page, project, "28-activity-log");

  // ── Whose an enquiry is (16 §7.3), in a rep's words and in the definition ──
  await see(rep.page, "/dashboard", "first sales rep to have");
  await shot(rep.page, project, "29-rep-dashboard");
  await see(rep.page, "/performance");
  await button(rep.page, "What does Enquiries mean?").click();
  await expect(sheet(rep.page).getByText("first sales rep to have")).toBeVisible();
  await shot(rep.page, project, "30-what-enquiries-means");

  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const found = Object.fromEntries(Object.entries(checks).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(checks).map((check) => [check, {}])));
});
