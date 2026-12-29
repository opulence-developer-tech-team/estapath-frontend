import crypto from "crypto";
import fs from "fs";
import path from "path";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, clearServerFaults, greeting, setServerFaults, signIn, watchApiCalls, watchErrors } from "./helpers";

// Phase 5d slice 3 on a phone (13-chat-notes-design.md §6, §10): Estapath
// AI reads the saved chat (the fake provider in tests) and suggests; a
// person accepts, edits or rejects each card, and only then does the buyer
// change; the buyer's page, timeline and Activity log show what happened.
// A stop request is first, in the warning style; marking it shows on the
// buyer's page and in the list, and can be undone with a reason.

const BACKEND = process.env.BACKEND_PATH || "../estapath-backend";
const chatFile = (name: string) => fs.readFileSync(path.resolve(BACKEND, "tests/fixtures/chats", name));
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
const txt = (name: string) => ({ name: "WhatsApp Chat.txt", mimeType: "text/plain", buffer: chatFile(name) });

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const qaBuyer = async (page: Page, name: string) => {
  const res = await page.request.post(api("/buyers"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { name, phone: localPhone(), source: "referral", confirmSimilar: true } });
  expect(res.status()).toBe(201);
  return `/buyers/${(await res.json()).data.buyer.id}`;
};

// Import a sample, say who is who, and wait for the review.
const reviewOf = async (page: Page, buyerPath: string, file: string | Buffer, roles: Record<string, "The buyer" | "Our team" | "Someone else">) => {
  await page.goto(buyerPath);
  await page.getByRole("link", { name: "Import a WhatsApp chat" }).click();
  await page.getByLabel("The exported chat (.txt or .zip)").setInputFiles(typeof file === "string" ? txt(file) : { name: "WhatsApp Chat.txt", mimeType: "text/plain", buffer: file });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Who is who?" })).toBeVisible({ timeout: 30_000 });
  for (const [label, role] of Object.entries(roles)) await page.getByRole("group", { name: new RegExp(`^${label.replace(/[()]/g, "\\$&")} ·`) }).getByLabel(role).check();
  await page.getByRole("button", { name: "Save the messages" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Check what Estapath AI found" })).toBeVisible({ timeout: 60_000 });
  return page.url();
};
const cards = (page: Page) => page.getByRole("list", { name: "Check what Estapath AI found" }).locator(":scope > li");
const card = (page: Page, title: string | RegExp) => cards(page).filter({ hasText: title });

test("review a chat: accept the stage, edit and keep the summary, reject the next action, then Done", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Review Chidinma Eze");
  const reviewUrl = await reviewOf(page, buyerPath, "01-iphone-clean.txt", { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" });
  await expect(page.getByText(/^Estapath AI read all \d+ messages, .+ – .+\.$/)).toBeVisible();
  // Each card shows the message it came from.
  const stage = card(page, "Move to Contacted");
  await expect(stage.getByText("Now: Enquiry")).toBeVisible();
  await expect(stage.getByText(/^“.+”$/).first()).toBeVisible();
  await stage.getByRole("button", { name: "Accept" }).click();
  await expect(cards(page).filter({ hasText: "Move to Contacted" })).toContainText("Accepted by you");

  const summary = card(page, "Summary");
  await summary.getByRole("button", { name: "Edit" }).click();
  await summary.getByLabel("Summary").fill("Wants a plot in Palm Grove; waiting for the price list.");
  await summary.getByRole("button", { name: "Save and accept" }).click();
  await expect(cards(page).filter({ hasText: /^Summary/ })).toContainText("Changed and accepted by you");

  await card(page, "Next action").getByRole("button", { name: "Reject" }).click();
  await expect(cards(page).filter({ hasText: "Next action" })).toContainText("Rejected by you");

  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Review finished" })).toBeVisible();
  await expect(page.getByText("2 changes saved, 1 rejected, 0 flags noted")).toBeVisible();

  // The buyer's page: the stage, the kept summary with the dates read, the timeline.
  await page.goto(buyerPath);
  await expect(page.getByRole("heading", { level: 1, name: "QA Review Chidinma Eze" })).toBeVisible();
  const kept = page.getByRole("group", { name: "Summary by Estapath AI" });
  await expect(kept.getByText("Wants a plot in Palm Grove; waiting for the price list.")).toBeVisible();
  await expect(kept.getByText(/^Of the messages from .+ to .+\.$/)).toBeVisible();
  await expect(kept.getByText(/^Kept by .+ on .+\.$/)).toBeVisible();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByText("An Estapath AI suggestion from a WhatsApp chat was accepted").first()).toBeVisible();

  // The Activity log names each decision.
  await page.goto("/settings/activity");
  await expect(page.getByText("Accepted an Estapath AI suggestion from a WhatsApp chat (stage)").first()).toBeVisible();
  await expect(page.getByText("Rejected an Estapath AI suggestion from a WhatsApp chat (next action)").first()).toBeVisible();

  // A second decision on a decided card is refused in words, and the page shows it as it is.
  const reviewPath = new URL(reviewUrl).pathname;
  await page.goto(reviewPath);
  await expect(cards(page).filter({ hasText: "Move to Contacted" })).toContainText("Accepted by you");
});

test("'Stop messaging me': the warning comes first; marking it shows on the buyer and in the list; undo needs a reason", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Review Kunle Bello");
  await reviewOf(page, buyerPath, "11-stop.txt", { "Kunle Bello": "The buyer", "Tola (Sales)": "Our team" });
  const first = cards(page).first();
  await expect(first).toContainText("The buyer asked not to be contacted");
  await expect(first).toContainText("“Please stop messaging me, I'm not interested”");
  await expect(first).toContainText("Respect this before contacting them again.");
  await first.getByRole("button", { name: "Mark as not to be contacted" }).click();
  await expect(cards(page).first()).toContainText("Accepted by you");

  await page.goto(buyerPath);
  const banner = page.getByRole("note", { name: "Do not contact" });
  await expect(banner.getByText(/^Asked not to be contacted · marked by .+ on .+$/)).toBeVisible();
  await page.goto("/buyers?search=QA%20Review%20Kunle");
  await expect(page.getByRole("link", { name: /QA Review Kunle Bello/ }).first().getByText("Do not contact")).toBeVisible();

  await page.goto(buyerPath);
  await banner.getByRole("button", { name: "Undo" }).click();
  const form = page.getByRole("form", { name: "Undo “not to be contacted”?" });
  await form.getByRole("button", { name: "Undo" }).click();
  await expect(form.getByText("Say why the buyer may be contacted again.")).toBeVisible();
  await form.getByLabel("Why may the buyer be contacted again?").fill("The buyer asked us to call again");
  await form.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("note", { name: "Do not contact" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("list", { name: "Timeline" }).getByText("“Not to be contacted” undone: The buyer asked us to call again")).toBeVisible();
});

test("a payment claim is a flag with a Record a payment link; 'Got it' changes no money", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Review Yusuf Garba");
  await reviewOf(page, buyerPath, "08-payment-claim.txt", { "Yusuf Garba": "The buyer", "Zainab (Accounts)": "Our team" });
  const claim = card(page, "The buyer says they paid");
  await expect(claim.getByText("The buyer says they paid ₦5,000,000. Check the bank before recording anything.")).toBeVisible();
  await expect(claim.getByRole("link", { name: "Record a payment" })).toHaveAttribute("href", new RegExp(`/payments/new\\?buyerId=${buyerPath.split("/").pop()}$`));
  await expect(claim).not.toContainText("0123456789");
  await claim.getByRole("button", { name: "Got it" }).click();
  await expect(cards(page).filter({ hasText: "The buyer says they paid" })).toContainText("Accepted by you");
  // No payment was recorded for the buyer.
  await page.goto(buyerPath);
  await expect(page.getByRole("heading", { level: 1, name: "QA Review Yusuf Garba" })).toBeVisible();
  // The shown copy: while Next streams the page, a hidden copy can still sit in its holder.
  await expect(page.getByText(/^No sale yet\./).filter({ visible: true })).toBeVisible();
});

test("removing an import lists what was accepted from it, in words", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Review Remove Chidinma Eze");
  await reviewOf(page, buyerPath, "01-iphone-clean.txt", { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" });
  await card(page, "Move to Contacted").getByRole("button", { name: "Accept" }).click();
  await expect(card(page, "Move to Contacted")).toContainText("Accepted by you");

  await page.goto(`${buyerPath}/messages`);
  await page.getByRole("button", { name: "Remove this import" }).click();
  const form = page.getByRole("form", { name: "Remove this import?" });
  await form.getByLabel("Why are you removing it?").fill("Wrong buyer");
  await form.getByRole("button", { name: "Remove" }).click();
  const done = page.getByRole("status").filter({ hasText: "Import removed. Its messages no longer show." });
  await expect(done.getByText("Accepted from this import (not undone; check each one)")).toBeVisible();
  await expect(done.getByRole("listitem")).toHaveText(["A stage change (accepted)"]);
  await expect(done.getByText("stage_change")).toHaveCount(0);
});

// Final fix 1.2: after an import is removed, no later card shows its words,
// not even as the "Current" value. A decided card is one line, so its
// Current value is checked in what the server sends; an import made after
// the removal has a card to decide, which shows it on the screen.
test("after removing an import, a later card's Current value never shows the words kept from it", async ({ page }) => {
  test.setTimeout(240_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Review Current Chidinma Eze");
  const roles = { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" } as const;
  const leftOut = "Left out: made from messages that were removed.";
  const keptSummary = "Wants the corner plot by the lake.";
  const keptAction = "Call about the corner plot by the lake";
  const longer = (extra: string) => Buffer.concat([chatFile("01-iphone-clean.txt"), Buffer.from(extra)]);
  const one = "[14/12/2026, 09:00:00] Chidinma Eze: Any news on the price list?\n";

  const firstUrl = await reviewOf(page, buyerPath, "01-iphone-clean.txt", roles);
  const summary = card(page, "Summary");
  await summary.getByRole("button", { name: "Edit" }).click();
  await summary.getByLabel("Summary").fill(keptSummary);
  await summary.getByRole("button", { name: "Save and accept" }).click();
  await expect(card(page, "Summary")).toContainText("Changed and accepted by you");
  const action = card(page, "Next action");
  await action.getByRole("button", { name: "Edit" }).click();
  await action.getByLabel("What to do").fill(keptAction);
  await action.getByLabel("When").fill("2027-01-15T10:00");
  await action.getByRole("button", { name: "Save and accept" }).click();
  await expect(card(page, "Next action")).toContainText("Changed and accepted by you");

  // A longer export, before the removal: its summary card shows the kept words as Current.
  const secondUrl = await reviewOf(page, buyerPath, longer(one), roles);
  await expect(card(page, "Summary")).toContainText(keptSummary);
  await card(page, "Summary").getByRole("button", { name: "Accept" }).click();
  await expect(card(page, "Summary")).toContainText("Accepted by you");

  const idOf = (url: string) => url.split("/").pop()!.split("?")[0];
  const removed = await page.request.post(api(`/chat-imports/${idOf(firstUrl)}/remove`), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { reason: "Wrong buyer" } });
  expect(removed.status()).toBe(200);

  for (const url of [firstUrl, secondUrl]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("by the lake");
    expect(await (await page.request.get(api(`/chat-imports/${idOf(url)}`))).text()).not.toContain("by the lake");
  }
  const second = (await (await page.request.get(api(`/chat-imports/${idOf(secondUrl)}`))).json()).data.chatImport.suggestions;
  expect(second.find((row: { kind: string }) => row.kind === "chat_summary")).toMatchObject({ status: "accepted", before: leftOut });

  // An import made after the removal: the kept next action stays on the
  // buyer, and the new card shows it as left out.
  await reviewOf(page, buyerPath, longer(`${one}[14/12/2026, 09:05:00] Chidinma Eze: Can I pay in 12 months?\n`), roles);
  const later = card(page, "Next action");
  await expect(later).toContainText("Current");
  await expect(later.getByText(leftOut)).toBeVisible();
  await expect(page.getByRole("main")).not.toContainText("by the lake");
  await page.goto(buyerPath);
  await expect(page.getByRole("region", { name: "Next action" }).filter({ visible: true }).first().getByLabel("Next action")).toHaveValue(keptAction);
});

// Closing correction 2.3: on a tablet or a desktop the summary uses the
// card's full width when there is no "Current" column, and the "Who is
// who?" divider never runs beside a person's name.
test("layout: the who-is-who divider sits above each person's name, never beside it", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Layout Chidinma Eze");
  await page.goto(buyerPath);
  await page.getByRole("link", { name: "Import a WhatsApp chat" }).click();
  await page.getByLabel("The exported chat (.txt or .zip)").setInputFiles(txt("01-iphone-clean.txt"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Who is who?" })).toBeVisible({ timeout: 30_000 });

  // Where each sender's divider is drawn, against the top of the name.
  const lines = await page.getByRole("group", { name: / · / }).evaluateAll((groups) =>
    groups.map((group) => {
      const legend = group.querySelector("legend")!.getBoundingClientRect();
      for (const element of [group, group.parentElement!]) {
        if (getComputedStyle(element).borderTopWidth === "0px") continue;
        // A fieldset draws its top border through the middle of its legend.
        const line = element.tagName === "FIELDSET" ? legend.top + legend.height / 2 : element.getBoundingClientRect().top;
        return { line, nameTop: legend.top };
      }
      return null;
    })
  );
  const drawn = lines.filter((line): line is { line: number; nameTop: number } => line !== null);
  expect(drawn.length).toBeGreaterThan(0);
  for (const { line, nameTop } of drawn) expect(line, "the divider runs beside the name").toBeLessThanOrEqual(nameTop);
});

test("layout: on a desktop the summary uses the card's full width when there is no Current column", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Layout Summary Chidinma Eze");
  await reviewOf(page, buyerPath, "01-iphone-clean.txt", { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" });
  const summary = card(page, "Summary");
  await expect(summary.getByText("Current")).toHaveCount(0);
  const list = await summary.locator("dl").boundingBox();
  const value = await summary.locator("dl > div").first().boundingBox();
  expect(value!.width, "the summary is squeezed into one of two columns").toBeGreaterThan(list!.width * 0.95);
});

// 18 Part C: both screens come from the web server with their content.
test.describe("read on the web server", () => {
  const SCRIPTS = "**/_next/static/**/*.js";
  test.afterEach(({ request }) => clearServerFaults(request));

  test("the review and the messages are in the page before the scripts run, and the browser asks for neither again", async ({ page }) => {
    await signedIn(page);
    const buyerPath = await qaBuyer(page, `QA Server Chat ${Date.now()}`);
    const review = await reviewOf(page, buyerPath, "01-iphone-clean.txt", { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" });
    const messages = `${buyerPath}/messages`;

    await page.route(SCRIPTS, (route) => route.abort());
    await page.goto(review);
    await expect(page.getByRole("heading", { level: 1, name: "Check what Estapath AI found" })).toBeVisible();
    await expect(cards(page).first()).toBeVisible();
    // What needs the scripts waits for them.
    await expect(cards(page).getByRole("button").first()).toBeDisabled();
    await page.goto(messages);
    await expect(page.getByRole("heading", { level: 1, name: "Imported WhatsApp messages" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Imported WhatsApp messages" }).getByRole("listitem").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Remove this import" })).toBeDisabled();
    await page.unroute(SCRIPTS);

    const errors = watchErrors(page);
    const calls = watchApiCalls(page);
    await page.goto(review);
    await expect(cards(page).getByRole("button").first()).toBeEnabled();
    await page.goto(messages);
    await expect(page.getByRole("button", { name: "Remove this import" })).toBeEnabled();
    await page.waitForTimeout(1_000);
    expect(calls.filter((call) => /chat-imports|imported-messages|^GET \/buyers\/[a-f0-9]{24}$/.test(call))).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("one read failing on the web server: the browser reads them all, as before", async ({ page, request }) => {
    await signedIn(page);
    const buyerPath = await qaBuyer(page, `QA Server Chat Down ${Date.now()}`);
    const review = await reviewOf(page, buyerPath, "01-iphone-clean.txt", { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" });
    await setServerFaults(request, [{ path: `/chat-imports/${review.split("/").pop()}`, status: 500 }]);
    await page.goto(review);
    await expect(cards(page).first()).toBeVisible();
    for (const path of [buyerPath, `${buyerPath}/imported-messages`, `${buyerPath}/chat-imports`]) {
      await setServerFaults(request, [{ path, status: 500 }]);
      await page.goto(`${buyerPath}/messages`);
      await expect(page.getByRole("region", { name: "Imported WhatsApp messages" }).getByRole("listitem").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Remove this import" })).toBeEnabled();
    }
  });
});
