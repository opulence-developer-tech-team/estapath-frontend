import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { Browser, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedChoices, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { saveShot } from "../shotFile";
import { holdLinks, lagosAt, letters, messageBox, openRow, openToday, qaRecords, QaBuyer, readApi, rowOf, sendLink, sheet, shown, summary, worded } from "../walkthrough/today";
import { apiAs, NEW_PASSWORD, nextEmail, SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Phase 6 (doc 15 §12): Today and the message on a buyer's page, in every
// state, with every design check (axe WCAG 2.1 A/AA, "e.g." placeholders,
// clipped figures; on a phone 48 px touch targets and nothing under the
// FAB). All must be 0. A QA rep with their own QA buyers and sales; links are
// stopped in the browser.
//
//   DESIGN_SET=6 DESIGN_SHOTS=after npm run design:shots

type Check = "axe" | "touchTargets" | "underFab" | "placeholders" | "clipped";
const checks: Record<Check, Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

const shot = async (page: Page, project: string, name: string) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter(shown)).toHaveCount(0);
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  // A sheet is looked at as it covers the screen; a page from its top, in full.
  const open = await sheet(page).count();
  if (open) {
    await page.waitForTimeout(400);
    await saveShot(await page.screenshot(), file());
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
    const fixed = '[data-nav-bar], [data-testid="fab"]';
    if (project === "phone") await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await saveShot(await page.screenshot({ fullPage: true }), file());
    if (project === "phone") await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = [...(await clippedFigures(page)), ...(await clippedChoices(page))];
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    if (!open) checks.underFab[name] = await textUnderFab(page);
  }
};

const button = (scope: Page | ReturnType<typeof sheet>, name: string | RegExp) => scope.getByRole("button", { name, ...(typeof name === "string" && { exact: true }) }).filter(shown).first();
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
  await holdLinks(context);
  const page = await context.newPage();
  return { context, page };
};
const close = async (page: Page) => {
  await button(sheet(page), "Close").click();
  await expect(sheet(page)).toHaveCount(0);
};

test("Phase 6 screens", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const options = { viewport, isMobile, hasTouch, deviceScaleFactor };
  const owner = await personOf(browser, options);
  const rep = await personOf(browser, options);
  const { page } = rep;

  await signIn(owner.page, SEEDED.owner, seedPassword());
  const email = `qa+shots-${project}-${letters().toLowerCase()}@example.com`;
  const invite = await apiAs(owner).write("post", "/invitations", { email, role: "sales_rep", firstName: "Temi" });
  expect(invite.status()).toBe(201);
  await page.goto((await nextEmail(email, 0)).link!);
  await page.getByLabel("Last name").fill(letters());
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Join team" }).click();
  await expect(page).toHaveURL(/\/today$/, { timeout: 60_000 });
  await expect(page.getByText("Buyers given to you will appear here")).toBeVisible();
  await shot(page, project, "01-first-day");

  const { user } = await readApi(rep.context.request, "/auth/me");
  const make = qaRecords(owner.context.request, user.id);
  await make.estate(`shots ${project} ${letters()}`, 5);
  const b: Record<string, QaBuyer> = {
    late: await make.buyer("Amaka", make.due(-3, "Send the survey plan")),
    today: await make.visit("Chidi", lagosAt(0, "23:50")),
    visited: await make.visit("Halima", lagosAt(-1, "10:00")),
    fresh: await make.buyer("Funke"),
    owing: await make.owing("Emeka"),
    paused: await make.owing("Grace"),
    off: await make.owing("Musa", { reminders: false }),
    part: await make.owing("Kemi"),
    sms: await make.buyer("Bola", { ...make.due(-1), preferredChannel: "sms" }),
    idle: await make.buyer("Ngozi", { stage: "contacted" }),
    done: await make.buyer("Sade", make.due(0)),
    stop: await make.buyer("Kunle", make.due(-2)),
  };
  await make.write("patch", `/buyers/${b.paused.id}/switches`, { paymentRemindersPausedUntil: lagosAt(5, "00:00"), pauseReason: "Travelling until next week" });
  await make.write("post", "/payments", { amountMinor: 10_000_000, paidAt: lagosAt(0, "12:00").slice(0, 10), method: "bank_transfer", saleId: b.part.saleId });
  // Asked not to be contacted, from an imported chat.
  const upload = await owner.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/chat-imports?buyerId=${b.stop.id}&name=chat.txt`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "text/plain", "Idempotency-Key": crypto.randomUUID() },
    data: fs.readFileSync(path.join(WALKTHROUGH.backendPath, "tests/fixtures/chats/11-stop.txt")),
  });
  const { chatImport } = (await upload.json()).data;
  await make.write("post", `/chat-imports/${chatImport.id}/confirm`, { roles: (chatImport.senders as { index: number; label: string }[]).map((sender) => ({ index: sender.index, role: sender.label === "Kunle Bello" ? "buyer" : "staff" })) });
  await expect.poll(async () => (await readApi(owner.context.request, `/chat-imports/${chatImport.id}`)).chatImport.status, { timeout: 120_000 }).toBe("ready_for_review");
  await owner.page.goto(`/buyers/${b.stop.id}/chat-import/${chatImport.id}`);
  await button(owner.page, "Mark as not to be contacted").click();
  await expect.poll(async () => (await readApi(owner.context.request, `/buyers/${b.stop.id}`)).buyer.optedOut).toBeTruthy();

  // ── The list and the message ──
  await openToday(page);
  await openRow(page, b.late.name);
  await shot(page, project, "02-list-ai-wording");
  const box = messageBox(page, b.late.name);
  await button(page, "Use the plain message").click();
  await shot(page, project, "03-plain-message");
  await box.fill("Good day, please pay to 0123456789 GTBank");
  await expect(rowOf(page, b.late.name).getByRole("alert").first()).toBeVisible();
  await shot(page, project, "04-account-number");
  await box.fill("A long message. ".repeat(70));
  await shot(page, project, "05-too-long");
  // Another row, its wording still on the way, then none.
  await page.route("**/message-drafts", async (route) => {
    if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, 12_000));
    await route.abort().catch(() => undefined);
  });
  await openToday(page);
  await rowOf(page, b.fresh.name).getByRole("button", { expanded: false }).first().click();
  await expect(rowOf(page, b.fresh.name).getByText("Improving the wording…")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await saveShot(await page.screenshot({ fullPage: true }), path.join(DESIGN.outDir, project, "06-improving-the-wording.webp"));
  await expect(rowOf(page, b.fresh.name).getByText("Estapath AI's wording isn't available now.")).toBeVisible();
  await shot(page, project, "07-no-ai-wording");
  await page.unroute("**/message-drafts");
  await openToday(page);
  await openRow(page, b.sms.name);
  await shot(page, project, "08-sms");
  await openRow(page, b.owing.name);
  await shot(page, project, "09-instalment-reminder");
  await openRow(page, b.paused.name);
  await shot(page, project, "10-paused");
  await openRow(page, b.off.name);
  await shot(page, project, "11-reminders-off");
  await openRow(page, b.part.name);
  await shot(page, project, "12-payment-waiting");
  if (await rowOf(page, b.stop.name).count()) {
    await openRow(page, b.stop.name);
    await shot(page, project, "13-not-to-be-contacted");
  }

  // ── The sheets ──
  await openRow(page, b.late.name);
  await button(page, "Later").click();
  await shot(page, project, "14-later");
  await button(sheet(page), "Pick a date").click();
  await shot(page, project, "15-pick-a-date");
  await close(page);
  await rowOf(page, b.late.name).getByRole("link", { name: "Call" }).click();
  await shot(page, project, "16-call");
  await close(page);
  await sendLink(page, b.late.name).click();
  await expect(sheet(page)).toBeVisible();
  await shot(page, project, "17-did-you-send-it");
  await close(page);
  await expect(page.getByRole("region", { name: "Messages to answer for" })).toBeVisible();
  await shot(page, project, "18-message-to-answer-for");
  await button(page.getByRole("region", { name: "Messages to answer for" }) as never, "Answer").click();
  await button(sheet(page), "Yes, I sent it").click();
  await expect(rowOf(page, b.late.name)).toHaveCount(0);
  await openRow(page, b.visited.name);
  await button(page, "How did it go?").click();
  await shot(page, project, "19-how-did-it-go");
  await button(sheet(page), "They came").click();
  await shot(page, project, "20-they-came");
  await close(page);
  await button(page, "How did it go?").click();
  await button(sheet(page), "No-show").click();
  await expect(button(page, "Not now")).toBeVisible();
  await worded(page);
  await shot(page, project, "21-after-a-no-show");
  await button(page, "Not now").click();
  await openRow(page, b.today.name);
  await sendLink(page, b.today.name).click();
  await button(sheet(page), "Yes, I sent it").click();
  await expect(page.getByRole("region", { name: "Later today" })).toBeVisible();
  await openRow(page, b.idle.name);
  await shot(page, project, "22-later-today-and-no-next-step");
  await button(page, "Set next step").click();
  await shot(page, project, "23-set-next-step");
  await close(page);

  // ── The buyer's page ──
  await page.goto(`/buyers/${b.late.id}`);
  await button(page, "Write a message").click();
  await expect(page.getByLabel("Message", { exact: true }).filter(shown)).toBeVisible();
  await worded(page);
  await shot(page, project, "24-buyer-message-and-timeline");
  page.once("dialog", (dialog) => void dialog.accept());
  await button(page, "I didn't send this").click();
  await expect(page.getByText(/^Not sent \(corrected by /).filter(shown)).toBeVisible();
  await shot(page, project, "25-marked-not-sent");
  await page.goto(`/buyers/${b.owing.id}`);
  await button(page, "Pause reminders until a day").click();
  await shot(page, project, "26-pause-reminders");

  // ── The Owner's view ──
  const nobody = await qaRecords(owner.context.request).buyer("Peter");
  await owner.page.goto("/today");
  await openRow(owner.page, nobody.name);
  await shot(owner.page, project, "27-owner-list");
  await button(owner.page, "Give to a rep").click();
  await shot(owner.page, project, "28-give-to-a-rep");
  await close(owner.page);
  await owner.page.goto(`/today?rep=${user.id}`);
  await expect(summary(owner.page)).toBeVisible();
  await openRow(owner.page, b.part.name);
  await shot(owner.page, project, "29-a-reps-list");

  // ── Not yours, unreadable, and all done ──
  await page.goto(`/today?rep=${user.id.replace(/.$/, (last: string) => (last === "0" ? "1" : "0"))}`);
  await expect(page.getByRole("alert").filter({ hasText: /./ }).filter(shown)).toBeVisible();
  await shot(page, project, "30-not-your-list");
  for (const buyer of Object.values(b).filter((one) => one !== b.done)) {
    const gone = await owner.context.request.delete(`${WALKTHROUGH.apiUrl}/api/v1/buyers/${buyer.id}`, { headers: { Origin: WALKTHROUGH.appUrl } });
    if (!gone.ok()) await make.write("patch", `/buyers/${buyer.id}/assignment`, { assignedUserId: (await readApi(owner.context.request, "/auth/me")).user.id });
  }
  await openToday(page);
  await openRow(page, b.done.name);
  await button(page, "Later").click();
  await button(sheet(page), /^Next week/).click();
  await expect(page.getByText("You're clear for today")).toBeVisible();
  await shot(page, project, "31-clear-for-today");

  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const found = Object.fromEntries(Object.entries(checks).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(checks).map((check) => [check, {}])));
});
