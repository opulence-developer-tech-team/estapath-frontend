import crypto from "crypto";
import fs from "fs";
import path from "path";
import zlib from "zlib";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, greeting, signIn } from "./helpers";
import { holdWithTwoCopies } from "./streamedPage";

// Phase 5d slice 2 on a phone (13-chat-notes-design.md §10): importing a
// WhatsApp chat onto a QA buyer by file, by paste and as a .zip; who is
// who; the messages apart from the timeline; the same chat again; removing
// an import and importing it again; a group chat whose other people are
// never shown; and the same file after a discard. The AI's review is in
// chatReview.spec.ts.

const BACKEND = process.env.BACKEND_PATH || "../estapath-backend";
const chatFile = (name: string) => fs.readFileSync(path.resolve(BACKEND, "tests/fixtures/chats", name));
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;

// A zip holding the chat (deflated, with its CRC) and a photo beside it.
const zipOf = (entries: { name: string; data: Buffer }[]) => {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const body = zlib.deflateRawSync(entry.data);
    const name = Buffer.from(entry.name);
    const crc = zlib.crc32(entry.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(entry.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    centrals.push(central, name);
    offset += 30 + name.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
};

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// A QA buyer through the API; returns the buyer page's path.
const qaBuyer = async (page: Page, name: string) => {
  const res = await page.request.post(api("/buyers"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { name, phone: localPhone(), source: "referral", confirmSimilar: true } });
  expect(res.status()).toBe(201);
  return `/buyers/${(await res.json()).data.buyer.id}`;
};

// From the buyer page: Import a WhatsApp chat → the file → Continue.
const startWithFile = async (page: Page, buyerPath: string, file: { name: string; mimeType: string; buffer: Buffer }) => {
  await page.goto(buyerPath);
  await page.getByRole("link", { name: "Import a WhatsApp chat" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Import a WhatsApp chat" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await page.getByLabel("The exported chat (.txt or .zip)").setInputFiles(file);
  await page.getByRole("button", { name: "Continue" }).click();
};

// Who is who: each sender's choice by its label, then Save the messages.
const chooseAndSave = async (page: Page, roles: Record<string, "The buyer" | "Our team" | "Someone else">) => {
  await expect(page.getByRole("heading", { level: 1, name: "Who is who?" })).toBeVisible({ timeout: 30_000 });
  for (const [label, role] of Object.entries(roles)) {
    await page.getByRole("group", { name: new RegExp(`^${label} ·`) }).getByLabel(role).check();
  }
  await page.getByRole("button", { name: "Save the messages" }).click();
  // Slice 3: after saving, Estapath AI reads the chat and the review shows;
  // a chat with nothing new is not read ("Messages saved").
  await expect(page.getByRole("heading", { level: 1, name: /^(Check what Estapath AI found|Messages saved)$/ })).toBeVisible({ timeout: 60_000 });
};

const txt = (name: string) => ({ name: "WhatsApp Chat.txt", mimeType: "text/plain", buffer: chatFile(name) });
// The one a person sees: a hidden copy can wait beside it (streamedPage.ts).
const noMessages = (page: Page) => page.getByText("No imported messages yet.").filter({ visible: true });
const SAMPLE_1 = { "Chidinma Eze": "The buyer", "Ada Okafor": "Our team" } as const;

test("import a chat by file: who is who, the messages apart from the timeline, the same file again", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  // Nothing is saved before who is who.
  await expect(page.getByText(/Messages from people you mark as Someone else won't be saved/)).toBeVisible();
  await chooseAndSave(page, SAMPLE_1);
  await expect(page.getByText(/messages? saved$/).first()).toBeVisible();

  await page.getByRole("link", { name: "View messages" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Imported WhatsApp messages" })).toBeVisible();
  await expect(page.getByText("Good morning, is Palm Grove still selling plots?")).toBeVisible();
  await expect(page.getByText("Photo or file (not imported)").first()).toBeVisible();

  // The buyer's timeline: one "chat imported" line, not the messages.
  await page.goto(buyerPath);
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByText(/^WhatsApp chat imported: \d+ messages$/)).toBeVisible();
  await expect(timeline.getByText("Good morning, is Palm Grove still selling plots?")).toHaveCount(0);

  // The same file again: stopped, with the way to the messages.
  await page.getByRole("link", { name: "Import a WhatsApp chat" }).click();
  await page.getByLabel("The exported chat (.txt or .zip)").setInputFiles(txt("01-iphone-clean.txt"));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/^This chat was already imported on .+\. Nothing new\.$/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Open the buyer's messages" })).toBeVisible();
});

test("paste a chat; a longer export later saves only the new messages", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  const lines = chatFile("01-iphone-clean.txt").toString("utf8").trimEnd().split("\n");
  await page.goto(`${buyerPath}/chat-import`);
  await page.getByLabel("Paste the chat").check();
  await page.getByLabel("The chat's text").fill(lines.slice(0, 6).join("\n"));
  await page.getByRole("button", { name: "Continue" }).click();
  await chooseAndSave(page, SAMPLE_1);
  await expect(page.getByText("6 messages saved")).toBeVisible();

  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await chooseAndSave(page, SAMPLE_1);
  await expect(page.getByText(new RegExp(`^${lines.length - 6} new messages saved, 6 messages already saved before$`))).toBeVisible();
});

test("a .zip export: only the chat is read", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  const zip = zipOf([
    { name: "_chat.txt", data: chatFile("01-iphone-clean.txt") },
    { name: "IMG-20261203-WA0001.jpg", data: crypto.randomBytes(500) },
  ]);
  await startWithFile(page, buyerPath, { name: "WhatsApp Chat - Chidinma.zip", mimeType: "application/zip", buffer: zip });
  await expect(page.getByText("1 photo or file in the zip, not imported")).toBeVisible({ timeout: 30_000 });
  await chooseAndSave(page, SAMPLE_1);
});

test("a group chat: messages from Someone else are never shown", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Ikenna Okoro");
  await startWithFile(page, buyerPath, txt("12-group.txt"));
  await expect(page.getByText("This looks like a group chat. Only the buyer's and the team's messages are saved.")).toBeVisible({ timeout: 30_000 });
  await chooseAndSave(page, { "Ikenna Okoro": "The buyer", "Ada Okafor": "Our team", "Femi Ade": "Our team", "Obinna Okoro": "Someone else" });
  await expect(page.getByText("8 messages from other people left out")).toBeVisible();
  await page.getByRole("link", { name: "View messages" }).click();
  await expect(page.getByText("I want a plot for my family")).toBeVisible();
  await expect(page.getByText("Make una reduce price")).toHaveCount(0);
  await expect(page.getByText("Obinna Okoro")).toHaveCount(0);
});

test("remove an import with a reason, then import the same chat again", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await chooseAndSave(page, SAMPLE_1);
  await page.getByRole("link", { name: "View messages" }).click();
  await page.getByRole("button", { name: "Remove this import" }).click();
  const form = page.getByRole("form", { name: "Remove this import?" });
  await expect(form.getByText(/will no longer show on QA Chat Chidinma Eze's page, and Estapath AI won't read them again\.$/)).toBeVisible();
  await form.getByRole("button", { name: "Remove" }).click();
  await expect(form.getByText("Say why you are removing it.")).toBeVisible();
  await form.getByLabel("Why are you removing it?").fill("Wrong buyer");
  await form.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Import removed. Its messages no longer show.")).toBeVisible();
  await expect(noMessages(page)).toBeVisible();

  await page.goto(buyerPath);
  await expect(page.getByRole("list", { name: "Timeline" }).getByText("WhatsApp chat import removed: Wrong buyer")).toBeVisible();
  // The same chat again is allowed, and saves every message.
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await chooseAndSave(page, SAMPLE_1);
  await expect(page.getByText(/^\d+ messages saved$/)).toBeVisible();
});

test("discard before saving: nothing is saved, and the same file can come in again", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await expect(page.getByRole("heading", { level: 1, name: "Who is who?" })).toBeVisible({ timeout: 30_000 });
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Discard this import" }).click();
  await expect(page).toHaveURL(new RegExp(`${buyerPath}$`));
  // Held while the page streams in, when the sentence is there twice, one hidden.
  const held = await holdWithTwoCopies(page, "No imported messages yet.");
  await page.goto(`${buyerPath}/messages`);
  await held.reached();
  await expect(noMessages(page)).toBeVisible();
  await held.letGo();
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await chooseAndSave(page, SAMPLE_1);
});

test("the check for \"No imported messages yet.\" still fails when the sentence is missing, or shown twice", async ({ page }) => {
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  const held = await holdWithTwoCopies(page, "No imported messages yet.");
  await page.goto(`${buyerPath}/messages`);
  await held.reached();
  const check = () => expect(noMessages(page)).toBeVisible({ timeout: 500 });
  await check();
  // Shown twice: a second copy beside the one on screen.
  await noMessages(page).evaluate((shown) => shown.after(shown.cloneNode(true)));
  await expect(check()).rejects.toThrow(/strict mode violation/);
  // Missing: only the hidden copy is left.
  await page.evaluate(() => document.querySelectorAll("p").forEach((line) => line.textContent === "No imported messages yet." && line.checkVisibility() && line.remove()));
  await expect(page.getByText("No imported messages yet.")).toHaveCount(1);
  await expect(check()).rejects.toThrow(/element\(s\) not found/);
});

test("who is who needs exactly one buyer", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page);
  const buyerPath = await qaBuyer(page, "QA Chat Chidinma Eze");
  await startWithFile(page, buyerPath, txt("01-iphone-clean.txt"));
  await expect(page.getByRole("heading", { level: 1, name: "Who is who?" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("group", { name: /^Chidinma Eze ·/ }).getByLabel("The buyer").check();
  await page.getByRole("group", { name: /^Ada Okafor ·/ }).getByLabel("The buyer").check();
  await page.getByRole("button", { name: "Save the messages" }).click();
  await expect(page.getByText("Choose exactly one person as the buyer.")).toBeVisible();
});
