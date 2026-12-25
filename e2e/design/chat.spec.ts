import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Locator, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// Phase 5d: WhatsApp chats and inspection notes on a phone, a tablet and a
// desktop, with every design check (axe WCAG 2.1 A/AA, "e.g." placeholders,
// clipped figures; on a phone 48 px touch targets and nothing under the
// FAB). All must be 0. Every record is a QA one made by this run ("QA
// Design …" buyers, so the walkthrough reset clears them); no money is
// recorded. The stack runs the fake AI provider.
//
//   DESIGN_SET=5d DESIGN_SHOTS=after npm run design:shots

const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
};

// The whole page; a phone also gets the first screen as the person sees it.
const shot = async (page: Page, project: string, name: string, at?: Locator) => {
  await settle(page);
  // A phone's first shot is the screen as seen, scrolled to the part shown;
  // a full-page shot always starts from the top, or the fixed header and
  // menu are drawn part-way down the image.
  if (at && project === "phone") await at.scrollIntoViewIfNeeded();
  else await page.evaluate(() => window.scrollTo(0, 0));
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  if (project === "phone") {
    await saveShot(await page.screenshot(), file());
    const fixed = '[data-nav-bar], [data-testid="fab"]';
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await page.evaluate(() => window.scrollTo(0, 0));
    await saveShot(await page.screenshot({ fullPage: true }), file("-full"));
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  } else {
    await saveShot(await page.screenshot({ fullPage: true }), file());
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = await clippedFigures(page);
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    checks.underFab[name] = await textUnderFab(page);
  }
};

const signIn = async (page: Page) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
};

const api = (request: APIRequestContext) => async (method: "get" | "post", url: string, data?: unknown) => {
  const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, {
    headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }) },
    ...(data !== undefined && { data }),
  });
  expect(res.ok(), `${method.toUpperCase()} ${url}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};

const letters = () => Array.from(crypto.randomBytes(5), (byte) => String.fromCharCode(97 + (byte % 26))).join("");
const designBuyer = async (request: APIRequestContext) => {
  const name = `QA Design ${letters().replace(/^./, (c) => c.toUpperCase())}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await api(request)("post", "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  return buyer.id as string;
};

const chatFile = (name: string) => ({ name: "WhatsApp Chat.txt", mimeType: "text/plain", buffer: fs.readFileSync(path.join(WALKTHROUGH.backendPath, "tests/fixtures/chats", name)) });
type Role = "The buyer" | "Our team" | "Someone else";
const SAMPLE_1: Record<string, Role> = { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" };
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const cards = (page: Page) => page.getByRole("list", { name: "Check what Estapath AI found" }).filter({ visible: true }).first().locator(":scope > li");
const cardOf = (page: Page, title: string) => cards(page).filter({ hasText: title }).first();

const startImport = async (page: Page, buyerId: string) => {
  await page.goto(`/buyers/${buyerId}`);
  await page.getByRole("link", { name: "Import a WhatsApp chat" }).filter({ visible: true }).first().click();
  await expect(heading(page, "Import a WhatsApp chat")).toBeVisible({ timeout: 30_000 });
};
const fileIn = async (page: Page, buyerId: string, file: ReturnType<typeof chatFile>) => {
  await startImport(page, buyerId);
  await page.getByLabel("The exported chat (.txt or .zip)").setInputFiles(file);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(heading(page, "Who is who?")).toBeVisible({ timeout: 60_000 });
};
const choose = async (page: Page, roles: Record<string, Role>) => {
  for (const [label, role] of Object.entries(roles)) await page.getByRole("group", { name: new RegExp(`^${label.replace(/[()+]/g, "\\$&")} ·`) }).getByLabel(role).check();
};
const save = async (page: Page) => {
  await page.getByRole("button", { name: "Save the messages" }).click();
  await expect(heading(page, /^(Check what Estapath AI found|Messages saved)$/)).toBeVisible({ timeout: 120_000 });
};

// A site visit at Palm Grove Estate tomorrow, opened at "How did it go?".
const outcomeForm = async (page: Page, request: APIRequestContext) => {
  const buyerId = await designBuyer(request);
  const { estates } = await api(request)("get", "/estates");
  const palm = (estates as { id: string; name: string }[]).find((estate) => estate.name === "Palm Grove Estate")!;
  await api(request)("post", "/inspections", { buyerId, estateId: palm.id, type: "physical", scheduledAt: new Date(Date.now() + 86_400_000).toISOString() });
  await page.goto(`/buyers/${buyerId}`);
  const visits = page.getByRole("region", { name: "Inspections" }).filter({ visible: true }).first();
  await visits.getByRole("listitem").first().getByRole("button", { name: "Completed" }).click();
  const form = page.getByRole("form", { name: "How did it go?" });
  await expect(form).toBeVisible();
  return { form, visits };
};

test("Chat and inspection note screens", async ({ page }, testInfo) => {
  test.setTimeout(900_000);
  const project = testInfo.project.name;
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];

  await signIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });

  // 1. The buyer page: the WhatsApp chat card before any import.
  const buyerId = await designBuyer(page.request);
  await page.goto(`/buyers/${buyerId}`);
  await expect(page.getByRole("link", { name: "Import a WhatsApp chat" }).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "01-buyer-chat-card");

  // 2–3. The import page: a file, and the paste choice.
  await startImport(page, buyerId);
  await shot(page, project, "02-import-file");
  await page.getByLabel("Paste the chat").check();
  await expect(page.getByLabel("The chat's text")).toBeVisible();
  await shot(page, project, "03-import-paste");

  // 4. Who is who, with a choice not made yet: the error.
  await fileIn(page, buyerId, chatFile("01-iphone-clean.txt"));
  await shot(page, project, "04-who-is-who");
  await page.getByRole("button", { name: "Save the messages" }).click();
  await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  await shot(page, project, "05-who-is-who-error");

  // 6–8. The review: the cards, the summary being edited, then decided.
  await choose(page, SAMPLE_1);
  await save(page);
  await expect(heading(page, "Check what Estapath AI found")).toBeVisible();
  const reviewUrl = page.url();
  await shot(page, project, "06-review");
  const summary = cardOf(page, "Summary");
  await summary.getByRole("button", { name: "Edit" }).click();
  await expect(summary.getByLabel("Summary")).toBeVisible();
  await shot(page, project, "07-review-edit-summary", summary);
  await summary.getByLabel("Summary").fill("Wants a plot in Palm Grove; waiting for the price list.");
  await summary.getByRole("button", { name: "Save and accept" }).click();
  await expect(cardOf(page, "Summary")).toContainText("Changed and accepted by you");
  await cardOf(page, "Move to Contacted").getByRole("button", { name: "Accept" }).click();
  await expect(cardOf(page, "Move to Contacted")).toContainText("Accepted by you");
  await cardOf(page, "Next action").getByRole("button", { name: "Reject" }).click();
  await expect(cardOf(page, "Next action")).toContainText("Rejected by you");
  await shot(page, project, "08-review-decided");

  // 9. Review finished.
  await page.goto(reviewUrl);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(heading(page, "Review finished")).toBeVisible();
  await shot(page, project, "09-review-finished");

  // 10. The buyer page: the kept summary with the dates read, the timeline.
  await page.goto(`/buyers/${buyerId}`);
  const kept = page.getByRole("group", { name: "Summary by Estapath AI" }).filter({ visible: true }).first();
  await expect(kept.getByText(/^Of the messages from .+ to .+\.$/)).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "10-buyer-summary", kept);

  // 11–13. The imported messages, the remove form, and after removal.
  await page.goto(`/buyers/${buyerId}/messages`);
  await expect(heading(page, "Imported WhatsApp messages")).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "11-messages");
  await page.getByRole("button", { name: "Remove this import" }).click();
  const remove = page.getByRole("form", { name: "Remove this import?" });
  await remove.getByRole("button", { name: "Remove" }).click();
  await expect(remove.getByText("Say why you are removing it.")).toBeVisible();
  await shot(page, project, "12-remove-form", remove);
  await remove.getByLabel("Why are you removing it?").fill("Wrong buyer");
  await remove.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Import removed. Its messages no longer show.")).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "13-removed");

  // 14. A group chat: the notice and four people.
  const groupBuyer = await designBuyer(page.request);
  await fileIn(page, groupBuyer, chatFile("12-group.txt"));
  await expect(page.getByText("This looks like a group chat. Only the buyer's and the team's messages are saved.")).toBeVisible();
  await shot(page, project, "14-group-who-is-who");

  // 15. A payment claim: only a flag, with Record a payment.
  const claimBuyer = await designBuyer(page.request);
  await fileIn(page, claimBuyer, chatFile("08-payment-claim.txt"));
  await choose(page, { "Yusuf Garba": "The buyer", "Zainab (Accounts)": "Our team" });
  await save(page);
  await expect(cardOf(page, "The buyer says they paid")).toBeVisible();
  await shot(page, project, "15-payment-claim", cardOf(page, "The buyer says they paid"));

  // 16–18. A stop request first; the Do not contact banner; its undo form.
  const stopBuyer = await designBuyer(page.request);
  await fileIn(page, stopBuyer, chatFile("11-stop.txt"));
  await choose(page, { "Kunle Bello": "The buyer", "Tola (Sales)": "Our team" });
  await save(page);
  await expect(cards(page).first()).toContainText("The buyer asked not to be contacted");
  await shot(page, project, "16-stop-warning");
  await cards(page).first().getByRole("button", { name: "Mark as not to be contacted" }).click();
  await expect(cards(page).first()).toContainText("Accepted by you");
  await page.goto(`/buyers/${stopBuyer}`);
  const banner = page.getByRole("note", { name: "Do not contact" }).filter({ visible: true }).first();
  await expect(banner).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "17-do-not-contact");
  await banner.getByRole("button", { name: "Undo" }).click();
  const undo = page.getByRole("form", { name: "Undo “not to be contacted”?" });
  await undo.getByRole("button", { name: "Undo" }).click();
  await expect(undo.getByText("Say why the buyer may be contacted again.")).toBeVisible();
  await shot(page, project, "18-undo-form", undo);

  // 19. The messages saved, Estapath AI unavailable (the fake's outage marker).
  const downBuyer = await designBuyer(page.request);
  const lines = chatFile("01-iphone-clean.txt").buffer.toString("utf8").trimEnd().split("\n");
  await startImport(page, downBuyer);
  await page.getByLabel("Paste the chat").check();
  await page.getByLabel("The chat's text").fill([...lines.slice(0, 5), lines[5].replace(/: (.*)$/, ": $1 FAKE-AI-UNAVAILABLE")].join("\n"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(heading(page, "Who is who?")).toBeVisible({ timeout: 60_000 });
  await choose(page, SAMPLE_1);
  await save(page);
  await expect(page.getByText("Estapath AI is unavailable right now. The messages are saved. Try reading again.")).toBeVisible();
  await shot(page, project, "19-chat-ai-unavailable");

  // 20–22. The inspection outcome: the form, filled in from a note, saved.
  const first = await outcomeForm(page, page.request);
  await shot(page, project, "20-outcome-form", first.form);
  await first.form.getByLabel("Your note (optional)").fill("came with his wife, liked plot A-4 and plot 999, worried about the road, call him next week");
  await first.form.getByRole("button", { name: "Fill in with AI" }).click();
  await expect(first.form.getByRole("status")).toContainText("Estapath AI filled in the form from your note.", { timeout: 60_000 });
  await shot(page, project, "21-outcome-filled", first.form);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + 4 * 86_400_000));
  await first.form.getByLabel("Follow-up date").fill(`${day}T09:00`);
  await first.form.getByRole("button", { name: "Save outcome" }).click();
  await expect(first.visits.getByRole("listitem").first()).toContainText("Filled in with Estapath AI from the rep's note", { timeout: 30_000 });
  await shot(page, project, "22-outcome-saved", first.visits);

  // 23. Fill in with AI while Estapath AI is unavailable: the manual path.
  const second = await outcomeForm(page, page.request);
  await second.form.getByLabel("Your note (optional)").fill("liked plot A-4 FAKE-AI-UNAVAILABLE");
  await second.form.getByRole("button", { name: "Fill in with AI" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "You can still fill in the form yourself and save it." })).toBeVisible({ timeout: 60_000 });
  await shot(page, project, "23-outcome-ai-unavailable", second.form);

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
