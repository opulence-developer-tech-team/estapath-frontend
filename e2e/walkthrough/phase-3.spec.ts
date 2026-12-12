import { readFile } from "node:fs/promises";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { expect, Locator, Page, Request, test } from "@playwright/test";
import { alert, apiAs, auditScreen, navTo, newPerson, Person, resetResults, runId, Scenario, seedPassword, SEEDED, greeting } from "./support";
import { WALKTHROUGH } from "./walkthrough.config";

// Phase 3 walkthrough: buyers and the pipeline, notes and calls, campaigns
// with links and QR codes, ref-code detection, inspections and the CSV
// export, as the Owner/Admin, two sales reps and another company. Runs after
// phase-2.spec.ts on the same stack; numbering carries on from it. Buyers
// this run makes have their own names and numbers; the seeded buyers and
// campaigns (spec §11, RUNBOOK §5) are only read.
test.describe.configure({ mode: "serial" });

const ID = runId();
const PHASE = 3;
const REP1 = { email: SEEDED.rep, firstName: "Tunde", name: "Tunde Bello" };
const REP2 = { email: SEEDED.rep2, firstName: "Ngozi", name: "Ngozi Eze" };
const SEEDED_BUYERS = { completed: "Halima Musa", rep2Scheduled: "Funmi Coker", rep1Scheduled: "Yusuf Abdullahi" };

// Shared by the scenarios of one project (phone or desktop).
const state: { pipelineBuyer?: string; pipelineUrl?: string; detectedBuyer?: string; detectedUrl?: string; campaign?: string } = {};

// A Nigerian mobile number no other step uses, as a person would type it.
let phoneCounter = Date.now() % 8_000_000;
const nextPhone = () => `0809${String(1_000_000 + (++phoneCounter % 8_999_999)).padStart(7, "0")}`;

// Tomorrow (or another day) at 10:00 in Lagos, for a datetime-local field.
const lagosLocal = (daysAhead: number, hour = 10) => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(Date.now() + daysAhead * 86_400_000)
  );
  return `${day}T${String(hour).padStart(2, "0")}:00`;
};

// ── Screen helpers (what a user does) ───────────────────────────────────────

// Next keeps visited pages mounted but hidden: look among the visible ones.
const field = (scope: Page | Locator, label: string) => scope.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const region = (page: Page, name: string) => page.getByRole("region", { name }).filter({ visible: true }).first();
const heading1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).filter({ visible: true }).first();
const headerStage = (page: Page, stage: string) => page.locator("header").getByText(stage, { exact: true }).filter({ visible: true }).first();
const buyerRows = (page: Page) => page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).first();
const messageWith = (page: Page, text: string) => page.getByRole("alert").filter({ hasText: text }).filter({ visible: true }).first();

const signInAs = async (person: Person, email: string, firstName: string) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(seedPassword());
  await button(page, "Sign in").click();
  // A slow database can hold sign-in past 30 s; if it doesn't go through,
  // say what the form said (as phase 4 does since 11 December).
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 }).catch(async (error: Error) => {
    const said = await alert(page).innerText({ timeout: 1_000 }).catch(() => "no message");
    throw new Error(`Still on sign-in (${said}): ${error.message.split("\n")[0]}`);
  });
  await expect(heading1(page, greeting(firstName))).toBeVisible();
};

const openBuyers = async (page: Page) => {
  await navTo(page, "Buyers");
  await expect(heading1(page, "Buyers")).toBeVisible();
};

const searchBuyers = async (page: Page, text: string) => {
  await field(page, "Search by name or phone number").fill(text);
  await expect(buyerRows(page).getByRole("listitem").filter({ hasText: text }).first()).toBeVisible();
};

const openBuyer = async (page: Page, name: string) => {
  await openBuyers(page);
  await searchBuyers(page, name);
  await buyerRows(page).getByRole("link").filter({ hasText: name }).first().click();
  await expect(heading1(page, name)).toBeVisible();
};

const fillNewBuyer = async (page: Page, name: string, phone: string, source = "Instagram") => {
  await page.goto("/buyers/new");
  await expect(heading1(page, "Add a buyer")).toBeVisible();
  await field(page, "Full name").fill(name);
  await field(page, "Phone number").fill(phone);
  await field(page, "Where did they come from?").selectOption({ label: source });
};

const moveStage = async (page: Page, to: string) => {
  const stage = region(page, "Stage");
  await field(stage, "Move to").selectOption({ label: to });
  await button(stage, "Move").click();
  await expect(headerStage(page, to)).toBeVisible();
  // The header moves at once (Part B); the snackbar comes when it's saved.
  await expect(page.getByText(`Moved to ${to}.`).first()).toBeVisible({ timeout: 30_000 });
};

const bookInspection = async (page: Page, daysAhead: number, kind = "Site visit") => {
  const card = region(page, "Inspections");
  await button(card, "Book inspection").click();
  await field(card, "Estate").selectOption({ label: "Palm Grove Estate" });
  await field(card, "Kind").selectOption({ label: kind });
  await field(card, "When").fill(lagosLocal(daysAhead));
  await button(card, "Book").click();
  return card;
};

// The owner's API view, for ids used by the attack checks.
const buyerIdByName = async (person: Person, name: string) => {
  const res = await apiAs(person).get(`/buyers?search=${encodeURIComponent(name)}&limit=5`);
  return ((await res.json()).data.buyers as { id: string; name: string }[]).find((buyer) => buyer.name === name)!.id;
};

const meId = async (person: Person) => ((await (await apiAs(person).get("/auth/me")).json()).data.user as { id: string }).id;

// Downloads the buyers file from the list's export button.
const downloadExport = async (page: Page, label = "Export CSV") => {
  const download = page.waitForEvent("download");
  await button(page, label).click();
  const file = await download;
  return { name: file.suggestedFilename(), text: await readFile((await file.path())!, "utf8") };
};

const csvNames = (text: string) =>
  text
    .replace(/^﻿/, "")
    .trim()
    .split("\r\n")
    .slice(1)
    .map((line) => (line.startsWith('"') ? line.slice(1, line.indexOf('"', 1)) : line.split(",")[0]));

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 19. A rep's pipeline on a phone (§13 done when) ─────────────────────────

test("19. A rep's pipeline", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "19", "A sales rep adds a buyer and moves them through every stage set by hand", PHASE);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;
  const name = `QA Pipeline ${testInfo.project.name} ${ID}`;
  const phone = nextPhone();
  state.pipelineBuyer = name;

  await s.step("Sign in as Tunde (sales rep)", "Dashboard greets Tunde", () => signInAs(rep, REP1.email, REP1.firstName), { critical: true });
  await s.step("Open Buyers from the menu", "Only Tunde's buyers, with stage chips and counts", async () => {
    await openBuyers(page);
    await expect(page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^All/ })).toBeVisible();
    const me = await meId(rep);
    const listed = (await (await apiAs(rep).get("/buyers?limit=100")).json()).data.buyers as { assignedUser?: { id: string } }[];
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.every((buyer) => buyer.assignedUser?.id === me)).toBe(true);
    return `${listed.length} buyers, all assigned to Tunde.`;
  });
  await s.step("Add a buyer with a number already used (seeded Chukwuemeka Obi)", "Stopped: the number belongs to a buyer, with a link to them", async () => {
    await fillNewBuyer(page, `QA Duplicate ${ID}`, "0806 410 0002");
    await button(page, "Add buyer").click();
    const duplicate = messageWith(page, "This phone number already belongs to a buyer.");
    await expect(duplicate).toBeVisible();
    await expect(duplicate.getByRole("link", { name: /Open/ })).toBeVisible();
  });
  await s.step("Add a new buyer", "Their page: Enquiry, assigned to you, Call and WhatsApp buttons", async () => {
    await fillNewBuyer(page, name, phone);
    await button(page, "Add buyer").click();
    await expect(heading1(page, name)).toBeVisible();
    await expect(headerStage(page, "Enquiry")).toBeVisible();
    await expect(region(page, "Assigned to")).toContainText("Assigned to you.");
    await expect(page.getByRole("link", { name: "Call" }).filter({ visible: true }).first()).toHaveAttribute("href", `tel:+234${phone.slice(1)}`);
    state.pipelineUrl = page.url();
  }, { critical: true });
  await s.step("Read the Move to list", "Enquiry to Negotiation and Lost; no Purchased, Paying instalments or Fully paid (Q32)", async () => {
    const moveTo = field(region(page, "Stage"), "Move to");
    for (const saleStage of ["Purchased", "Paying instalments", "Fully paid"]) await expect(moveTo.locator("option", { hasText: saleStage })).toHaveCount(0);
    return (await moveTo.locator("option").allInnerTexts()).join(", ");
  });
  await s.step("Move to Contacted, then Qualified", "The stage in the header changes; each move is on the timeline", async () => {
    await moveStage(page, "Contacted");
    await moveStage(page, "Qualified");
    await expect(region(page, "Timeline").getByText("Moved from Contacted to Qualified")).toBeVisible();
  });
  await s.step("Book a site visit at Palm Grove for tomorrow", "Booked; the buyer moves to Inspection scheduled on their own", async () => {
    const card = await bookInspection(page, 1);
    await expect(card.getByRole("listitem").first()).toContainText("Site visit");
    await expect(card.getByRole("listitem").first()).toContainText("Booked");
    await expect(headerStage(page, "Inspection scheduled")).toBeVisible();
  });
  await s.step("Mark it Completed with how it went and a follow-up", "Inspection completed; the follow-up becomes the next action", async () => {
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await button(visit, "Completed").click();
    const outcome = visit.getByRole("form", { name: "How did it go?" });
    await field(outcome, "Interest").selectOption({ label: "Very interested" });
    await field(outcome, "Concerns raised (optional)").fill("Road access");
    await field(outcome, "Follow-up (optional)").fill("Send the 12-month plan");
    await field(outcome, "Follow-up date").fill(lagosLocal(2, 11));
    await button(outcome, "Save outcome").click();
    await expect(visit).toContainText("Interest: Very interested");
    await expect(headerStage(page, "Inspection completed")).toBeVisible();
    await expect(field(region(page, "Next action"), "Next action")).toHaveValue("Send the 12-month plan");
  });
  await s.step("Move to Negotiation", "Negotiation", () => moveStage(page, "Negotiation"));
  await s.step("Move to Lost without a reason", "Please choose why the buyer was lost.", async () => {
    const stage = region(page, "Stage");
    await field(stage, "Move to").selectOption({ label: "Lost" });
    await button(stage, "Move").click();
    await expect(stage.getByRole("alert")).toContainText("Please choose why the buyer was lost.");
  });
  await s.step("Choose Price and move to Lost", "Lost, with the reason shown and on the timeline", async () => {
    const stage = region(page, "Stage");
    await field(stage, "Why was the buyer lost?").selectOption({ label: "Price" });
    await button(stage, "Move").click();
    await expect(headerStage(page, "Lost")).toBeVisible();
    await expect(region(page, "Timeline").getByText("Reason: Price")).toBeVisible();
  });
  await s.step("They come back: move to Negotiation again", "Negotiation; the lost reason is gone", async () => {
    await moveStage(page, "Negotiation");
    const id = state.pipelineUrl!.split("/").pop()!;
    const buyer = (await (await apiAs(rep).get(`/buyers/${id}`)).json()).data.buyer as { stage: string; lostReason?: string };
    expect(buyer).toMatchObject({ stage: "negotiation" });
    expect(buyer.lostReason).toBeUndefined();
  });
  await s.step("Add a note and log an answered call", "Both on the timeline with their badges; Last contact set", async () => {
    const timeline = region(page, "Timeline");
    const composer = timeline.getByRole("group", { name: "Add to the timeline" });
    await button(composer, "Note").click();
    await field(timeline, "Note").fill("Prefers calls after 5pm.");
    await button(timeline, "Add note").click();
    await expect(timeline.getByRole("listitem").filter({ hasText: "Prefers calls after 5pm." })).toHaveCount(1);
    await button(composer, "Call").click();
    await field(timeline, "Who called?").selectOption({ label: "I called them" });
    await field(timeline, "How did it go?").selectOption({ label: "Answered" });
    await field(timeline, "Length in minutes (optional)").fill("6");
    await button(timeline, "Log call").click();
    await expect(timeline.getByRole("listitem").filter({ hasText: "I called them · Answered · 6 min" })).toHaveCount(1);
    await expect(region(page, "Details")).toContainText("Last contact");
  });
  await s.step("Turn on AI sales follow-ups; try payment reminders", "Follow-ups on (on the timeline); reminders can't be turned on before a sale", async () => {
    const switches = region(page, "Automation");
    const ai = switches.getByRole("switch", { name: "AI sales follow-ups" });
    await ai.click();
    await expect(ai).toHaveAttribute("aria-checked", "true");
    await expect(switches.getByRole("switch", { name: "Payment reminders" })).toBeDisabled();
    await expect(region(page, "Timeline").getByText("AI sales follow-ups turned on")).toBeVisible();
  });
  await s.shot(page, "pipeline-buyer");
  await s.step("Back to Buyers, search by the number", "One row: the buyer at Negotiation", async () => {
    await openBuyers(page);
    await field(page, "Search by name or phone number").fill(phone);
    await expect(buyerRows(page).getByRole("listitem")).toHaveCount(1);
    await expect(buyerRows(page)).toContainText("Negotiation");
  });
  await s.shot(page, "buyers-search");
  await rep.context.close();
});

// ── 20. The seeded pipeline and assignment (Owner/Admin) ────────────────────

test("20. Seeded buyers and assignment", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "20", "The seeded buyers, and assigning a buyer (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA Assigned ${testInfo.project.name} ${ID}`;

  await s.step("Sign in as the Demo Estates owner", "Dashboard greets Adaeze", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step("Open Buyers", "Everyone's buyers, with assignees; a chip for each stage in use", async () => {
    await openBuyers(page);
    const chips = page.getByRole("group", { name: "Show buyers" });
    for (const stage of ["Enquiry", "Contacted", "Qualified", "Inspection scheduled", "Inspection completed", "Negotiation", "Lost"]) {
      await expect(chips.getByRole("button", { name: new RegExp(`^${stage}\\s*\\d+$`) })).toBeVisible();
    }
    await expect(buyerRows(page).getByText(new RegExp(`^(${REP1.name}|${REP2.name})$`)).first()).toBeVisible();
    return (await chips.innerText()).replace(/\s+/g, " ");
  });
  await s.shot(page, "owner-buyers");
  await s.step("Tap the Inspection completed chip", "Only buyers at that stage", async () => {
    await page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^Inspection completed/ }).click();
    await expect(page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^Inspection completed/ })).toHaveAttribute("aria-pressed", "true");
    await expect(buyerRows(page)).toHaveAttribute("aria-busy", "false");
    await expect
      // Compared without case: the badge raises the first letter by CSS.
      .poll(async () => (await buyerRows(page).getByRole("listitem").allInnerTexts()).every((row) => row.toLowerCase().includes("inspection completed")))
      .toBe(true);
    await page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^All/ }).click();
  });
  await s.step(`Open the seeded ${SEEDED_BUYERS.completed}`, "Inspection completed; the visit with its outcome; campaign IG-01; history on the timeline", async () => {
    await openBuyer(page, SEEDED_BUYERS.completed);
    await expect(headerStage(page, "Inspection completed")).toBeVisible();
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await expect(visit).toContainText("Completed");
    await expect(visit).toContainText("Interest: Very interested");
    await expect(region(page, "Campaign")).toContainText("Instagram Lekki reels (IG-01)");
    await expect(region(page, "Timeline").getByText("Moved from Enquiry to Inspection completed")).toBeVisible();
  });
  await s.shot(page, "seeded-buyer");
  await s.step("Add a buyer and assign them to Tunde", "Assigned to Tunde Bello, on the timeline", async () => {
    await fillNewBuyer(page, name, nextPhone(), "Referral");
    await button(page, "Add buyer").click();
    await expect(heading1(page, name)).toBeVisible();
    const assignment = region(page, "Assigned to");
    await field(assignment, "Assign to").selectOption({ label: REP1.name });
    await button(assignment, "Assign").click();
    await expect(region(page, "Timeline").getByText(`Assigned to ${REP1.name}`)).toBeVisible();
  }, { critical: true });
  const buyerUrl = page.url();
  await s.step("Tunde opens the buyer", "Tunde sees them", async () => {
    await signInAs(rep, REP1.email, REP1.firstName);
    await rep.page.goto(buyerUrl);
    await expect(heading1(rep.page, name)).toBeVisible();
  });
  await s.step("Owner reassigns them to Ngozi", "Assigned to Ngozi Eze", async () => {
    const assignment = region(page, "Assigned to");
    await field(assignment, "Assign to").selectOption({ label: REP2.name });
    await button(assignment, "Assign").click();
    await expect(region(page, "Timeline").getByText(`Assigned to ${REP2.name}`)).toBeVisible();
  });
  await s.step("Tunde reloads the buyer's page", "Buyer not found.; not in Tunde's list", async () => {
    await rep.page.reload();
    await expect(messageWith(rep.page, "Buyer not found.")).toBeVisible();
    await openBuyers(rep.page);
    await field(rep.page, "Search by name or phone number").fill(name);
    await expect(rep.page.getByText(/No buyer matches/).filter({ visible: true }).first()).toBeVisible();
  });
  await owner.context.close();
  await rep.context.close();
});

// ── 21. Campaigns, links and QR codes ───────────────────────────────────────

test("21. Campaigns", async ({ browser, request }, testInfo) => {
  const s = new Scenario(testInfo, "21", "Campaigns with a tracked link and QR code (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA TikTok ${testInfo.project.name} ${ID}`;
  let shortUrl = "";
  let code = "";

  await s.step("Sign in as the owner and open Campaigns", "The three seeded campaigns with their codes", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await navTo(page, "Campaigns");
    await expect(heading1(page, "Campaigns")).toBeVisible();
    const list = page.getByRole("list", { name: "Campaigns" }).filter({ visible: true }).first();
    for (const seeded of ["TK-01", "IG-01", "FB-01"]) await expect(list.getByText(seeded, { exact: true })).toBeVisible();
  }, { critical: true });
  await s.shot(page, "campaigns");
  await s.step("Add a TikTok campaign to WhatsApp with a message", "The preview shows the message with [ref …]; saved with the next TK code", async () => {
    await page.getByRole("link", { name: "Add campaign" }).filter({ visible: true }).first().click();
    await field(page, "Campaign name").fill(name);
    await field(page, "Platform").selectOption({ label: "TikTok" });
    await field(page, "WhatsApp number").fill("0803 100 2000");
    await field(page, "WhatsApp message (optional)").fill("Hi, I saw Palm Grove on TikTok");
    await expect(page.getByText("Hi, I saw Palm Grove on TikTok [ref …]").filter({ visible: true }).first()).toBeVisible();
    await button(page, "Add campaign").click();
    await expect(heading1(page, name)).toBeVisible();
    code = (await page.getByText(/^TK-\d{2,}$/).filter({ visible: true }).first().innerText()).trim();
    state.campaign = name;
    return `Code ${code}.`;
  }, { critical: true });
  await s.step("Add a link for the TikTok bio and show its QR code", "A short link and a QR code image", async () => {
    const links = region(page, "Links and QR codes");
    await field(links, "Where it appears").fill("TikTok bio");
    await button(links, "Add link").click();
    const row = links.getByRole("list", { name: "Links" }).getByRole("listitem").filter({ hasText: "TikTok bio" });
    shortUrl = (await row.getByText(/\/[A-Za-z0-9]{7}$/).innerText()).trim();
    await button(row, "QR code").click();
    await expect(row.getByRole("img", { name: "QR code for TikTok bio" })).toBeVisible();
    return shortUrl;
  });
  await s.shot(page, "campaign-link-qr");
  await s.step("Open the short link (as a buyer would)", "Sent to WhatsApp with the message and the code; the click is counted", async () => {
    const res = await request.get(shortUrl, { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    const location = new URL(res.headers().location);
    expect(location.host).toBe("wa.me");
    expect(location.searchParams.get("text")).toBe(`Hi, I saw Palm Grove on TikTok [ref ${code}]`);
    await page.reload();
    await expect(region(page, "Summary")).toContainText("1 click");
    return `302 to ${location.host}${location.pathname}`;
  });
  await s.step("Turn the link off and open it again", "This link is no longer active. (410)", async () => {
    await button(region(page, "Links and QR codes"), "Turn off TikTok bio").click();
    await expect(button(region(page, "Links and QR codes"), "Turn on TikTok bio")).toBeVisible();
    const res = await request.get(shortUrl, { maxRedirects: 0 });
    expect(res.status()).toBe(410);
    expect(await res.text()).toContain("This link is no longer active.");
  });
  await s.step("A sales rep types the Campaigns address", "You do not have access to this.", async () => {
    await signInAs(rep, REP1.email, REP1.firstName);
    await rep.page.goto("/campaigns");
    await expect(rep.page.getByText("You do not have access to this.").filter({ visible: true }).first()).toBeVisible();
  });
  await owner.context.close();
  await rep.context.close();
});

// ── 22. Ref-code detection ──────────────────────────────────────────────────

test("22. Ref-code detection", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "22", "A rep pastes the buyer's message and the campaign is found", PHASE);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;
  const name = `QA Pasted ${testInfo.project.name} ${ID}`;
  state.detectedBuyer = name;

  await s.step("Sign in as Tunde", "Dashboard", () => signInAs(rep, REP1.email, REP1.firstName), { critical: true });
  await s.step("Add a buyer and paste their first message with [ref tk-01]", "Found TK-01: TikTok December.", async () => {
    await fillNewBuyer(page, name, nextPhone(), "TikTok");
    await field(page, "Their first message (optional)").fill("Good evening, I'm interested in Palm Grove [ref tk-01]");
    await expect(page.getByText("Found TK-01: TikTok December.").filter({ visible: true }).first()).toBeVisible();
  });
  await s.step("Add the buyer", "Their Campaign card: TikTok December (TK-01)", async () => {
    await button(page, "Add buyer").click();
    await expect(heading1(page, name)).toBeVisible();
    await expect(region(page, "Campaign")).toContainText("TikTok December (TK-01)");
    state.detectedUrl = page.url();
  }, { critical: true });
  await s.step("Paste a later message mentioning IG-01", "Link to Instagram Lekki reels; on the timeline; TK-01 stays their campaign", async () => {
    const card = region(page, "Campaign");
    await field(card, "Paste a message from the buyer").fill("I also saw your reel, ref: IG-01");
    await button(card, "Link to Instagram Lekki reels").click();
    await expect(region(page, "Timeline").getByText("Came from the campaign Instagram Lekki reels (IG-01)")).toBeVisible();
    await expect(card).toContainText("TikTok December (TK-01)");
  });
  await s.step("Paste a message with no real code", "No campaign code found in this message.", async () => {
    const card = region(page, "Campaign");
    await field(card, "Paste a message from the buyer").fill("Please call me, ref NOTACODE1");
    await expect(card.getByText("No campaign code found in this message.")).toBeVisible();
  });
  await s.shot(page, "detected-campaign");
  await rep.context.close();
});

// ── 23. Inspections ─────────────────────────────────────────────────────────

test("23. Inspections", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "23", "Inspections: book, change, the Inspections page, cancel and no-show (sales rep)", PHASE);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;

  await s.step("Sign in as Tunde and open the buyer from scenario 22", "Their page", async () => {
    await signInAs(rep, REP1.email, REP1.firstName);
    await page.goto(state.detectedUrl!);
    await expect(heading1(page, state.detectedBuyer!)).toBeVisible();
  }, { critical: true });
  await s.step("Book a video tour for tomorrow", "Booked; Inspection scheduled", async () => {
    const card = await bookInspection(page, 1, "Video tour");
    await expect(card.getByRole("listitem").first()).toContainText("Video tour");
    await expect(headerStage(page, "Inspection scheduled")).toBeVisible();
  });
  await s.step("Change it to a site visit", "Site visit", async () => {
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await button(visit, "Change").click();
    await field(visit, "Kind").selectOption({ label: "Site visit" });
    await button(visit, "Save change").click();
    await expect(visit).toContainText("Site visit");
  });
  await s.step("Open Inspections from the menu", "The buyer under Tomorrow; no other rep's buyers", async () => {
    await navTo(page, "Inspections");
    await expect(heading1(page, "Inspections")).toBeVisible();
    await expect(page.getByRole("list", { name: "Tomorrow" }).filter({ visible: true }).first().getByText(state.detectedBuyer!)).toBeVisible();
    await expect(page.getByText(SEEDED_BUYERS.rep2Scheduled).filter({ visible: true })).toHaveCount(0);
  });
  await s.shot(page, "inspections-page");
  await s.step("Open the buyer from the list and cancel without a reason", "Please say why the inspection was cancelled.", async () => {
    await page.getByRole("list", { name: "Tomorrow" }).filter({ visible: true }).first().getByRole("link").filter({ hasText: state.detectedBuyer! }).click();
    await expect(heading1(page, state.detectedBuyer!)).toBeVisible();
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await button(visit, "Cancel it").click();
    await button(visit, "Cancel inspection").click();
    await expect(visit.getByRole("alert")).toContainText("Please say why the inspection was cancelled.");
  });
  await s.step("Give the reason and cancel", "Cancelled: Buyer travelling; the stage stays", async () => {
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await field(visit, "Why was it cancelled?").fill("Buyer travelling");
    await button(visit, "Cancel inspection").click();
    await expect(visit).toContainText("Cancelled: Buyer travelling");
    await expect(headerStage(page, "Inspection scheduled")).toBeVisible();
  });
  await s.step("Book another, then mark it No-show (confirm)", "No-show; the stage stays", async () => {
    await bookInspection(page, 2);
    const visit = region(page, "Inspections").getByRole("listitem").filter({ hasText: "Booked" }).first();
    await button(visit, "No-show").click();
    await expect(region(page, "Inspections").getByText("No-show", { exact: true }).first()).toBeVisible();
    await expect(headerStage(page, "Inspection scheduled")).toBeVisible();
  });
  await s.shot(page, "inspections-card");
  await rep.context.close();
});

// ── 24. CSV export ──────────────────────────────────────────────────────────

const savedPermissions = (page: Page) =>
  page.waitForResponse((response) => response.request().method() === "PATCH" && /\/users\/[a-f0-9]{24}\/permissions$/.test(response.url()));

test("24. CSV export", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "24", "Export buyers as CSV, by role and the Export data permission", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep1 = await newPerson(browser, testInfo);
  const rep2 = await newPerson(browser, testInfo);
  const { page } = owner;
  const team = (p: Page) => p.locator("li").filter({ hasText: REP2.email }).filter({ visible: true }).first();

  await s.step("Owner opens Buyers and taps Export CSV", "A buyers-<date>.csv file with the columns and every buyer", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await openBuyers(page);
    const file = await downloadExport(page);
    expect(file.name).toMatch(/^buyers-\d{4}-\d{2}-\d{2}\.csv$/);
    expect(file.text.startsWith("﻿Name,Phone,Stage,Source,Campaign,Assigned to")).toBe(true);
    const names = csvNames(file.text);
    expect(names).toEqual(expect.arrayContaining([SEEDED_BUYERS.completed, SEEDED_BUYERS.rep2Scheduled, SEEDED_BUYERS.rep1Scheduled]));
    return `${file.name}: ${names.length} buyers.`;
  }, { critical: true });
  await s.step("Tap the Negotiation chip and export", "Export these: only Negotiation buyers", async () => {
    await page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^Negotiation/ }).click();
    const file = await downloadExport(page, "Export these");
    const stages = file.text.trim().split("\r\n").slice(1).map((line) => line.split(",")[2]);
    expect(new Set(stages)).toEqual(new Set(["Negotiation"]));
    return `${stages.length} rows, all Negotiation.`;
  });
  await s.shot(page, "export-buttons");
  await s.step("Tunde (no Export data) opens Buyers", "No export button; the export address answers 403", async () => {
    await signInAs(rep1, REP1.email, REP1.firstName);
    await openBuyers(rep1.page);
    await expect(rep1.page.getByRole("button", { name: /^Export/ }).filter({ visible: true })).toHaveCount(0);
    expect((await apiAs(rep1).get("/exports/buyers")).status()).toBe(403);
  });
  await s.step("Owner gives Ngozi 'Export data' on Team", "Ticked after reload", async () => {
    await navTo(page, "Team");
    const box = team(page).getByRole("checkbox", { name: "Export data" });
    // The save must land before the reload, or the reload cancels it.
    await Promise.all([savedPermissions(page), box.check()]);
    await expect(team(page)).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(team(page).getByRole("checkbox", { name: "Export data" })).toBeChecked();
  });
  await s.step("Ngozi exports", "Only Ngozi's buyers (Funmi Coker, not Yusuf Abdullahi)", async () => {
    await signInAs(rep2, REP2.email, REP2.firstName);
    await openBuyers(rep2.page);
    const names = csvNames((await downloadExport(rep2.page)).text);
    expect(names).toContain(SEEDED_BUYERS.rep2Scheduled);
    expect(names).not.toContain(SEEDED_BUYERS.rep1Scheduled);
    return `${names.length} buyers.`;
  });
  await s.step("Owner takes 'Export data' away again", "Unticked; Ngozi's export answers 403", async () => {
    await Promise.all([savedPermissions(page), team(page).getByRole("checkbox", { name: "Export data" }).uncheck()]);
    await expect(team(page)).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(team(page).getByRole("checkbox", { name: "Export data" })).not.toBeChecked();
    expect((await apiAs(rep2).get("/exports/buyers")).status()).toBe(403);
  });
  for (const person of [owner, rep1, rep2]) await person.context.close();
});

// ── 25. Isolation and attacks ───────────────────────────────────────────────

test("25. Isolation", async ({ browser, request }, testInfo) => {
  const s = new Scenario(testInfo, "25", "Other companies and other reps can't reach these buyers", PHASE);
  const owner = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const rep1 = await newPerson(browser, testInfo);
  let funmiId = "";
  let rep2Id = "";

  await s.step("Sign in the Demo owner, Tunde, and the Second Homes owner", "Three dashboards", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(rep1, REP1.email, REP1.firstName);
    await signInAs(other, SEEDED.owner2, "Ibrahim");
    funmiId = await buyerIdByName(owner, SEEDED_BUYERS.rep2Scheduled);
    const users = (await (await apiAs(owner).get("/users")).json()).data.users as { id: string; email: string }[];
    rep2Id = users.find((user) => user.email === REP2.email)!.id;
  }, { critical: true });
  await s.step("Second Homes owner types a Demo buyer's address", "Buyer not found.", async () => {
    await other.page.goto(`/buyers/${funmiId}`);
    await expect(messageWith(other.page, "Buyer not found.")).toBeVisible();
    await expect(heading1(other.page, SEEDED_BUYERS.rep2Scheduled)).toHaveCount(0);
  });
  await s.step("Attack: Second Homes calls the buyer APIs with the Demo id", "404 for read, timeline, stage, note and the buyer's inspections", async () => {
    const api = apiAs(other);
    const codes = [
      (await api.get(`/buyers/${funmiId}`)).status(),
      (await api.get(`/buyers/${funmiId}/timeline`)).status(),
      (await api.write("patch", `/buyers/${funmiId}/stage`, { stage: "contacted" })).status(),
      (await api.write("post", `/buyers/${funmiId}/notes`, { body: "x" })).status(),
    ];
    codes.push((await api.get(`/inspections?buyerId=${funmiId}`)).status());
    expect(codes).toEqual([404, 404, 404, 404, 404]);
    return `Status codes: ${codes.join(", ")}.`;
  });
  await s.step("Tunde types Ngozi's buyer's address", "Buyer not found.", async () => {
    await rep1.page.goto(`/buyers/${funmiId}`);
    await expect(messageWith(rep1.page, "Buyer not found.")).toBeVisible();
  });
  await s.step("Attack: Tunde filters the list by Ngozi's id, and by unassigned", "Nothing: a rep's filters never widen their list", async () => {
    const api = apiAs(rep1);
    const byOther = (await (await api.get(`/buyers?assignedUserId=${rep2Id}`)).json()).data;
    const unassigned = (await (await api.get("/buyers?unassigned=true")).json()).data;
    expect(byOther.counts.total).toBe(0);
    expect(unassigned.counts.total).toBe(0);
    expect((await api.get(`/inspections?buyerId=${funmiId}`)).status()).toBe(404);
    expect((await api.write("patch", `/buyers/${funmiId}/stage`, { stage: "contacted" })).status()).toBe(404);
  });
  await s.step("Attack: Tunde assigns a buyer or edits a campaign", "403 for both", async () => {
    const api = apiAs(rep1);
    const codes = [
      (await api.write("patch", `/buyers/${funmiId}/assignment`, { assignedUserId: await meId(rep1) })).status(),
      (await api.write("post", "/campaigns", { name: "x", platform: "tiktok", destinationChannel: "whatsapp", destinationPhone: "08031002000", leadCaptureMethod: "tracked_link" })).status(),
    ];
    expect(codes).toEqual([403, 403]);
  });
  await s.step("Attack: operators and unknown keys", "400 for each", async () => {
    const api = apiAs(owner);
    const codes = [
      (await api.get("/buyers?search[$regex]=.*")).status(),
      (await api.get("/buyers?stage[$ne]=lost")).status(),
      (await api.get("/exports/buyers?assignedUserId[$exists]=true")).status(),
      (await api.write("post", "/buyers", { name: "x", phone: { $gt: "" }, source: "referral" })).status(),
    ];
    expect(codes).toEqual([400, 400, 400, 400]);
  });
  await s.step("Attack: the short link with an operator or a script", "Not found, with nothing echoed", async () => {
    const base = WALKTHROUGH.apiUrl;
    for (const path of ["/l/[$ne]=x", "/l/%3Cscript%3Ealert(1)%3C%2Fscript%3E"]) {
      const res = await request.get(`${base}${path}`, { maxRedirects: 0 });
      expect(res.status(), path).toBe(404);
      expect(await res.text()).not.toContain("<script>alert");
    }
  });
  await s.step("Second Homes exports", "Its own file holds none of Demo's buyers", async () => {
    const res = await apiAs(other).get("/exports/buyers");
    expect(res.status()).toBe(200);
    const text = await res.text();
    for (const name of Object.values(SEEDED_BUYERS)) expect(text).not.toContain(name);
  });
  await s.step("A buyer named like a script", "Shown as text on their page and in the list", async () => {
    const script = `QA <img src=x onerror=alert(1)> ${ID}`;
    await fillNewBuyer(owner.page, script, nextPhone(), "Referral");
    await button(owner.page, "Add buyer").click();
    await expect(heading1(owner.page, script)).toBeVisible();
    await openBuyers(owner.page);
    await searchBuyers(owner.page, ID);
    await expect(buyerRows(owner.page).getByText(script, { exact: true })).toBeVisible();
    expect(await owner.page.locator("img[src=x]").count()).toBe(0);
  });
  for (const person of [owner, other, rep1]) await person.context.close();
});

// ── 26. Activity log ────────────────────────────────────────────────────────

test("26. Activity log", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "26", "Phase 3 actions in the Activity log (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const log = () => page.getByRole("list", { name: "Activity log" }).filter({ visible: true }).first();
  // 25 entries a page, newest first: look back a few pages with Older.
  const findInLog = async (text: string | RegExp) => {
    for (let pages = 0; pages < 8; pages += 1) {
      // Wait for the page being loaded (slow 3G) before reading it.
      await expect(log()).toHaveAttribute("aria-busy", "false");
      if (await log().getByText(text).first().isVisible()) return;
      const older = button(page, "Older");
      // One page only: no Older button; the last page: Older is disabled.
      if (!(await older.count()) || !(await older.isEnabled())) break;
      await older.click();
      await expect(page.getByRole("navigation", { name: "Activity log pages" }).filter({ visible: true }).first()).toContainText(`Page ${pages + 2}`);
    }
    await expect(log().getByText(text).first()).toBeVisible();
  };

  await s.step("Sign in and open Activity log", "Activity log", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await navTo(page, "Activity log");
    await expect(heading1(page, "Activity log")).toBeVisible();
  }, { critical: true });
  await s.step("Show Buyers", "This run's stage moves and assignment, by Tunde and Adaeze", async () => {
    await field(page, "Show").selectOption({ label: "Buyers" });
    await findInLog(`Moved ${state.pipelineBuyer} from Negotiation to Lost`);
    await findInLog(`Reassigned QA Assigned ${testInfo.project.name} ${ID}`);
  });
  await s.step("Show Inspections", "Booked, changed and marked completed, cancelled and no-show", async () => {
    await field(page, "Show").selectOption({ label: "Inspections" });
    await findInLog(`Booked a site visit for ${state.pipelineBuyer} at Palm Grove Estate`);
    await findInLog(`Marked ${state.pipelineBuyer}'s inspection as completed`);
    await findInLog(`Marked ${state.detectedBuyer}'s inspection as cancelled`);
  });
  await s.step("Show Campaigns and Exports", "The new campaign, and the CSV exports with their counts", async () => {
    await field(page, "Show").selectOption({ label: "Campaigns" });
    await findInLog(new RegExp(`^Added the campaign ${state.campaign} \\(TK-\\d+\\)`));
    await field(page, "Show").selectOption({ label: "Exports" });
    await findInLog(/^Exported \d[\d,]* buyers to CSV$/);
    await findInLog(/^Exported \d[\d,]* buyers? at negotiation to CSV$/);
  });
  await s.shot(page, "activity-exports");
  await owner.context.close();
});

// ── 27. Accessibility ───────────────────────────────────────────────────────

test("27. Accessibility", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "27", "Accessibility of the Phase 3 screens", PHASE);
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
  await check("Buyers", () => openBuyers(page));
  await check("Add buyer with more details open", async () => {
    await page.goto("/buyers/new");
    await expect(heading1(page, "Add a buyer")).toBeVisible();
    await page.getByText("More details").filter({ visible: true }).first().click();
  });
  await check("A buyer's page with the call form and booking form open", async () => {
    await openBuyer(page, SEEDED_BUYERS.completed);
    await button(region(page, "Timeline").getByRole("group", { name: "Add to the timeline" }), "Call").click();
    await button(region(page, "Inspections"), "Book inspection").click();
  });
  await check("Inspections", async () => {
    await navTo(page, "Inspections");
    await expect(heading1(page, "Inspections")).toBeVisible();
  });
  await check("Campaigns", async () => {
    await navTo(page, "Campaigns");
    await expect(heading1(page, "Campaigns")).toBeVisible();
  });
  await check("A campaign's page", async () => {
    await page.getByRole("list", { name: "Campaigns" }).filter({ visible: true }).first().getByRole("link").filter({ hasText: "TikTok December" }).first().click();
    await expect(heading1(page, "TikTok December")).toBeVisible();
  });
  await s.step("Move a stage with the keyboard only", "Tab to Move to, choose with the keys, Enter moves", async () => {
    const name = `QA Keyboard ${testInfo.project.name} ${ID}`;
    await fillNewBuyer(page, name, nextPhone(), "Referral");
    await field(page, "Full name").focus();
    await page.keyboard.press("Enter");
    await expect(heading1(page, name)).toBeVisible();
    const moveTo = field(region(page, "Stage"), "Move to");
    await moveTo.focus();
    await moveTo.selectOption({ label: "Contacted" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(headerStage(page, "Contacted")).toBeVisible();
  });
  await owner.context.close();
});

// ── 28. Request times of the new screens ───────────────────────────────────

// The API calls a screen makes while it opens, with the time each took as
// the browser saw it (on the phone pass, through slow 3G).
const timedScreen = async (page: Page, open: () => Promise<void>, waitFor = /./) => {
  const seen: string[] = [];
  const onDone = (request: Request) => {
    if (!request.url().startsWith(WALKTHROUGH.apiUrl) || request.method() === "OPTIONS") return;
    const url = new URL(request.url());
    const timing = request.timing();
    const path = url.pathname.replace("/api/v1", "").replace(/[a-f0-9]{24}/g, ":id");
    seen.push(`${request.method()} ${path} ${Math.round(timing.responseEnd)} ms`);
  };
  page.on("requestfinished", onDone);
  await open();
  // A search waits out its pause in typing, and on slow 3G the answer can
  // land after the screen already shows a match: wait for it.
  await expect.poll(() => seen.some((line) => waitFor.test(line)), { timeout: 20_000 }).toBe(true);
  await page.waitForTimeout(1500);
  page.off("requestfinished", onDone);
  return seen.join("; ");
};

test("28. Request times", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "28", "Request times of the Phase 3 screens", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in the owner and Tunde", "Dashboards", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(rep, REP1.email, REP1.firstName);
  }, { critical: true });
  await s.step("Owner opens Buyers", "The list and its counts in one request", () =>
    timedScreen(page, async () => {
      await openBuyers(page);
      await expect(buyerRows(page).getByRole("listitem").first()).toBeVisible();
    })
  );
  await s.step("Owner searches buyers by name", "One request per pause in typing", () =>
    timedScreen(page, async () => {
      await searchBuyers(page, SEEDED_BUYERS.completed);
    }, /^GET \/buyers /)
  );
  await s.step("Owner opens a buyer's page", "The buyer, timeline, inspections, team and campaigns", () =>
    timedScreen(page, async () => {
      await buyerRows(page).getByRole("link").filter({ hasText: SEEDED_BUYERS.completed }).first().click();
      await expect(region(page, "Timeline").getByRole("listitem").first()).toBeVisible();
    })
  );
  await s.step("Owner moves a stage (on this run's keyboard buyer)", "One write", () =>
    timedScreen(page, async () => {
      await openBuyer(page, `QA Keyboard ${testInfo.project.name} ${ID}`);
      await moveStage(page, "Qualified");
    })
  );
  await s.step("Owner opens Campaigns", "The campaigns with their counts", () =>
    timedScreen(page, async () => {
      await navTo(page, "Campaigns");
      await expect(page.getByRole("list", { name: "Campaigns" }).filter({ visible: true }).first().getByRole("listitem").first()).toBeVisible();
    })
  );
  await s.step("Tunde opens Inspections", "His inspections, soonest first", () =>
    timedScreen(rep.page, async () => {
      await navTo(rep.page, "Inspections");
      await expect(heading1(rep.page, "Inspections")).toBeVisible();
      await expect(rep.page.getByText("Loading inspections…")).toHaveCount(0);
    })
  );
  await s.step("Owner exports all buyers", "One CSV request", () =>
    timedScreen(page, async () => {
      await openBuyers(page);
      await field(page, "Search by name or phone number").fill("");
      await expect(button(page, "Export CSV")).toBeVisible();
      await downloadExport(page);
    })
  );
  await owner.context.close();
  await rep.context.close();
});

// ── P3-FIX A4: the gaps in scenarios 19–28 ──────────────────────────────────

// A buyer's browser opens a short link. It records the click and redirects;
// WhatsApp and outside pages point at this machine (walkthrough.config), so
// the browser follows the redirect and the step reads where it was sent.
const openShortLink = async (page: Page, url: string) => {
  let sentTo = "";
  // The redirect's status is read after the browser has moved on, so the
  // read is kept and awaited before returning (it was a race before).
  let redirect: Promise<number> = Promise.resolve(0);
  const watch = (request: Request) => {
    const from = request.redirectedFrom();
    if (from?.url() === url) {
      sentTo = request.url();
      redirect = from.response().then((r) => r?.status() ?? 0);
    }
  };
  page.on("request", watch);
  const response = await page.goto(url).catch(() => null);
  page.off("request", watch);
  return { status: (await redirect) || (response?.status() ?? 0), sentTo };
};

// Reads a QR code image on the screen as a phone camera would.
const decodeQr = async (image: Locator) => {
  const png = PNG.sync.read(await image.screenshot());
  return jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data ?? null;
};

const openCampaign = async (page: Page, name: string) => {
  await navTo(page, "Campaigns");
  await page.getByRole("list", { name: "Campaigns" }).filter({ visible: true }).first().getByRole("link").filter({ hasText: name }).first().click();
  await expect(heading1(page, name)).toBeVisible();
};

const addLink = async (page: Page, label: string) => {
  const links = region(page, "Links and QR codes");
  await field(links, "Where it appears").fill(label);
  await button(links, "Add link").click();
  const row = links.getByRole("list", { name: "Links" }).getByRole("listitem").filter({ hasText: label });
  return { row, url: (await row.getByText(/\/[A-Za-z0-9]{7}$/).innerText()).trim() };
};

// ── 29. Edit and remove a buyer ─────────────────────────────────────────────

test("29. Edit and remove a buyer", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "29", "Editing a buyer's details, and removing a buyer (Owner/Admin; reps edit only their own)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = owner;
  const before = `QA Edit ${testInfo.project.name} ${ID}`;
  const after = `QA Edited ${testInfo.project.name} ${ID}`;
  const repBuyer = `QA Rep Edit ${testInfo.project.name} ${ID}`;
  const phone = nextPhone();
  let ownerBuyerUrl = "";
  let repBuyerUrl = "";

  await s.step("Sign in the owner and Tunde", "Two dashboards", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(rep, REP1.email, REP1.firstName);
  }, { critical: true });
  await s.step("Owner adds a buyer", "Their page", async () => {
    await fillNewBuyer(page, before, phone, "Referral");
    await button(page, "Add buyer").click();
    await expect(heading1(page, before)).toBeVisible();
    ownerBuyerUrl = page.url();
  }, { critical: true });
  await s.step("Tap Edit; change the name, city, budget and interests; save", "The page shows the new name, Lekki, the budget and Plot", async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).filter({ visible: true }).first().click();
    await expect(heading1(page, "Edit buyer")).toBeVisible();
    await field(page, "Full name").fill(after);
    await field(page, "City or area").fill("Lekki");
    await field(page, "Lowest budget").fill("15,000,000");
    await field(page, "Highest budget").fill("25,000,000");
    await page.getByRole("checkbox", { name: "Plot" }).filter({ visible: true }).first().check();
    await field(page, "What they're looking for").fill("A corner plot near the gate");
    await button(page, "Save changes").click();
    await expect(heading1(page, after)).toBeVisible();
    const details = region(page, "Details");
    await expect(details).toContainText("Lekki");
    await expect(details).toContainText("15,000,000");
    await expect(details).toContainText("25,000,000");
    await expect(details).toContainText("Plot");
    await expect(details).toContainText("A corner plot near the gate");
  });
  await s.step("Search the list for the new name", "One row with the new name; the old name finds nobody", async () => {
    await openBuyers(page);
    await searchBuyers(page, after);
    await expect(buyerRows(page).getByRole("listitem")).toHaveCount(1);
    await field(page, "Search by name or phone number").fill(`QA Edit ${testInfo.project.name} ${ID}`);
    await expect(page.getByText(/No buyer matches/).filter({ visible: true }).first()).toBeVisible();
  });
  await s.step("Tunde adds a buyer and edits their city", "Saved: the page shows Ikoyi", async () => {
    await fillNewBuyer(rep.page, repBuyer, nextPhone(), "Referral");
    await button(rep.page, "Add buyer").click();
    await expect(heading1(rep.page, repBuyer)).toBeVisible();
    repBuyerUrl = rep.page.url();
    await rep.page.getByRole("link", { name: "Edit", exact: true }).filter({ visible: true }).first().click();
    await field(rep.page, "City or area").fill("Ikoyi");
    await button(rep.page, "Save changes").click();
    await expect(heading1(rep.page, repBuyer)).toBeVisible();
    await expect(region(rep.page, "Details")).toContainText("Ikoyi");
  });
  await s.step("Tunde types the edit address of the owner's buyer", "Buyer not found.; the API answers 404", async () => {
    await rep.page.goto(`${ownerBuyerUrl}/edit`);
    await expect(messageWith(rep.page, "Buyer not found.")).toBeVisible();
    const id = ownerBuyerUrl.split("/").pop()!;
    const res = await apiAs(rep).write("patch", `/buyers/${id}`, { name: "QA Taken Over", phone, source: "referral", locationType: "in_country" });
    expect(res.status()).toBe(404);
    return `PATCH ${res.status()}`;
  });
  await s.step("Tunde's own buyer page", "No Remove buyer button; the API answers 403", async () => {
    await rep.page.goto(repBuyerUrl);
    await expect(heading1(rep.page, repBuyer)).toBeVisible();
    await expect(rep.page.getByRole("button", { name: "Remove buyer" }).filter({ visible: true })).toHaveCount(0);
    const res = await apiAs(rep).write("delete", `/buyers/${repBuyerUrl.split("/").pop()}`);
    expect(res.status()).toBe(403);
    return `DELETE ${res.status()}`;
  });
  await s.step("Owner taps Remove buyer and confirms", "Back on Buyers; the buyer is gone from the list and from search", async () => {
    await page.goto(ownerBuyerUrl);
    await expect(heading1(page, after)).toBeVisible();
    await button(page, "Remove buyer").click();
    await expect(heading1(page, "Buyers")).toBeVisible();
    await field(page, "Search by name or phone number").fill(after);
    await expect(page.getByText(/No buyer matches/).filter({ visible: true }).first()).toBeVisible();
    await field(page, "Search by name or phone number").fill(phone);
    await expect(page.getByText(/No buyer matches/).filter({ visible: true }).first()).toBeVisible();
  }, { critical: true });
  await s.step("Owner opens the removed buyer's address", "Buyer not found.", async () => {
    await page.goto(ownerBuyerUrl);
    await expect(messageWith(page, "Buyer not found.")).toBeVisible();
  });
  await s.step("Owner adds a new buyer with the removed buyer's number", "Added: the number is free again", async () => {
    const again = `QA Same Number ${testInfo.project.name} ${ID}`;
    await fillNewBuyer(page, again, phone, "Referral");
    await button(page, "Add buyer").click();
    await expect(heading1(page, again)).toBeVisible();
  });
  await owner.context.close();
  await rep.context.close();
});

// ── 30. Hide a note ─────────────────────────────────────────────────────────

test("30. Hide a note", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "30", "A note is hidden by the person who wrote it, and only by them", PHASE);
  const rep = await newPerson(browser, testInfo);
  const owner = await newPerson(browser, testInfo);
  const name = `QA Notes ${testInfo.project.name} ${ID}`;
  const timeline = (p: Page) => region(p, "Timeline");
  const noteItem = (p: Page, text: string) => timeline(p).getByRole("listitem").filter({ hasText: text });
  let buyerUrl = "";

  const addNote = async (text: string) => {
    const composer = timeline(rep.page).getByRole("group", { name: "Add to the timeline" });
    await button(composer, "Note").click();
    await field(timeline(rep.page), "Note").fill(text);
    await button(timeline(rep.page), "Add note").click();
    await expect(noteItem(rep.page, text)).toHaveCount(1);
  };

  await s.step("Tunde adds a buyer and two notes", "Both notes on the timeline", async () => {
    await signInAs(rep, REP1.email, REP1.firstName);
    await fillNewBuyer(rep.page, name, nextPhone(), "Referral");
    await button(rep.page, "Add buyer").click();
    await expect(heading1(rep.page, name)).toBeVisible();
    buyerUrl = rep.page.url();
    await addNote("Wrong number written here.");
    await addNote("Wants a corner plot.");
  }, { critical: true });
  await s.step("Tunde taps Hide on the first note and confirms", "The note disappears; the timeline says a note was hidden", async () => {
    await noteItem(rep.page, "Wrong number written here.").getByRole("button", { name: /^Hide/ }).click();
    await expect(noteItem(rep.page, "Wrong number written here.")).toHaveCount(0);
    await expect(timeline(rep.page).getByText("A note was hidden").first()).toBeVisible();
    await expect(noteItem(rep.page, "Wants a corner plot.")).toHaveCount(1);
  });
  await s.shot(rep.page, "note-hidden");
  await s.step("The owner opens the buyer", "Tunde's note shows with no Hide button; hiding it through the API answers 403", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await owner.page.goto(buyerUrl);
    const item = noteItem(owner.page, "Wants a corner plot.");
    await expect(item).toHaveCount(1);
    await expect(item.getByRole("button", { name: /^Hide/ })).toHaveCount(0);
    const id = buyerUrl.split("/").pop()!;
    const events = (await (await apiAs(owner).get(`/buyers/${id}/timeline?limit=50`)).json()).data.events as { id: string; kind: string; body?: string }[];
    const note = events.find((event) => event.body === "Wants a corner plot.")!;
    const res = await apiAs(owner).write("post", `/buyers/${id}/notes/${note.id}/hide`);
    expect(res.status()).toBe(403);
    await owner.page.reload();
    await expect(noteItem(owner.page, "Wants a corner plot.")).toHaveCount(1);
    return `POST hide ${res.status()}`;
  });
  await rep.context.close();
  await owner.context.close();
});

// ── 31. A campaign's life: edit, rep, QR, pause, resume, end ────────────────

test("31. Campaign lifecycle", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "31", "A campaign is edited, paused, resumed and ended; its QR code and its rep (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const buyer = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA Flyer ${testInfo.project.name} ${ID}`;
  const renamed = `QA Flyer Edited ${testInfo.project.name} ${ID}`;
  const lead = `QA Flyer Lead ${testInfo.project.name} ${ID}`;
  let code = "";
  let shortUrl = "";
  const follow = () => openShortLink(buyer.page, shortUrl);

  await s.step("Owner adds a WhatsApp campaign whose new buyers go to Tunde", "Saved with a TK code", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await page.goto("/campaigns/new");
    await field(page, "Campaign name").fill(name);
    await field(page, "Platform").selectOption({ label: "TikTok" });
    await field(page, "WhatsApp number").fill("0803 100 2000");
    await field(page, "WhatsApp message (optional)").fill("Hi, I have your flyer");
    await field(page, "New buyers go to (optional)").selectOption({ label: REP1.name });
    await button(page, "Add campaign").click();
    await expect(heading1(page, name)).toBeVisible();
    code = (await page.getByText(/^TK-\d{2,}$/).filter({ visible: true }).first().innerText()).trim();
    return `Code ${code}.`;
  }, { critical: true });
  await s.step("Add a link for the flyer and read its QR code with a camera", "The QR code holds exactly the short link", async () => {
    const link = await addLink(page, "Flyer");
    shortUrl = link.url;
    await button(link.row, "QR code").click();
    const image = link.row.getByRole("img", { name: "QR code for Flyer" });
    await expect(image).toBeVisible();
    const decoded = await decodeQr(image);
    expect(decoded).toBe(shortUrl);
    return `Decoded ${decoded}`;
  }, { critical: true });
  await s.shot(page, "campaign-qr");
  await s.step("A buyer opens the decoded link", "Sent on (302) to WhatsApp with the message and the code", async () => {
    const { status, sentTo } = await follow();
    expect(status).toBe(302);
    const location = new URL(sentTo);
    expect(location.host).toBe("wa.me");
    expect(location.searchParams.get("text")).toBe(`Hi, I have your flyer [ref ${code}]`);
    return `${location.host}${location.pathname}?text=${location.searchParams.get("text")}`;
  });
  await s.step("Owner edits the name and the message", "The new name; the preview reads the new message with the code", async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).filter({ visible: true }).first().click();
    await expect(heading1(page, "Edit campaign")).toBeVisible();
    await field(page, "Campaign name").fill(renamed);
    await field(page, "WhatsApp message (optional)").fill("Hello, I saw the new flyer");
    await expect(page.getByText(`Hello, I saw the new flyer [ref ${code}]`).filter({ visible: true }).first()).toBeVisible();
    await button(page, "Save changes").click();
    await expect(heading1(page, renamed)).toBeVisible();
    await expect(region(page, "Summary")).toContainText(`Hello, I saw the new flyer [ref ${code}]`);
  });
  await s.step("The buyer opens the link again", "WhatsApp with the new message", async () => {
    const location = new URL((await follow()).sentTo);
    expect(location.searchParams.get("text")).toBe(`Hello, I saw the new flyer [ref ${code}]`);
  });
  await s.step("Owner adds a buyer from the campaign and leaves the assignee alone", "Tunde is chosen for them; the buyer is assigned to Tunde (Q33)", async () => {
    await fillNewBuyer(page, lead, nextPhone(), "TikTok");
    await page.getByText("More details").filter({ visible: true }).first().click();
    await field(page, "Campaign (optional)").selectOption({ label: `${renamed} (${code})` });
    await expect(field(page, "Assign to").locator("option:checked")).toHaveText(REP1.name);
    await expect(page.getByText(`${REP1.name} runs this campaign, so they're chosen; you can change it.`).filter({ visible: true }).first()).toBeVisible();
    await button(page, "Add buyer").click();
    await expect(heading1(page, lead)).toBeVisible();
    await expect(field(region(page, "Assigned to"), "Assign to").locator("option:checked")).toHaveText(REP1.name);
    const id = page.url().split("/").pop()!;
    const saved = (await (await apiAs(owner).get(`/buyers/${id}`)).json()).data.buyer as { assignedUser?: { name: string } };
    expect(saved.assignedUser?.name).toBe(REP1.name);
  });
  await s.step("Through the API, with no assignee at all", "Assigned to Tunde", async () => {
    const campaigns = (await (await apiAs(owner).get("/campaigns")).json()).data.campaigns as { id: string; refCode: string }[];
    const campaignId = campaigns.find((campaign) => campaign.refCode === code)!.id;
    const res = await apiAs(owner).write("post", "/buyers", { name: `QA Flyer API ${testInfo.project.name} ${ID}`, phone: nextPhone(), source: "tiktok", campaignId });
    expect(res.status()).toBe(201);
    expect(((await res.json()).data.buyer as { assignedUser?: { name: string } }).assignedUser?.name).toBe(REP1.name);
  });
  await s.step("Owner pauses the campaign; the buyer opens the link", "This link is no longer active. (410)", async () => {
    await openCampaign(page, renamed);
    await button(page, "Pause").click();
    await expect(button(page, "Resume")).toBeVisible();
    const { status } = await follow();
    expect(status).toBe(410);
    await expect(buyer.page.getByText("This link is no longer active.")).toBeVisible();
    return `${status}`;
  });
  await s.shot(buyer.page, "link-no-longer-active");
  await s.step("Owner resumes it; the buyer opens the link", "WhatsApp again", async () => {
    await button(page, "Resume").click();
    await expect(button(page, "Pause")).toBeVisible();
    expect(new URL((await follow()).sentTo).host).toBe("wa.me");
  });
  await s.step("Owner ends the campaign (confirm)", "Ended; no Resume or Pause; the link is 410", async () => {
    await button(page, "End campaign").click();
    await expect(page.getByText("This campaign isn't active", { exact: false }).filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Resume|Pause)$/ }).filter({ visible: true })).toHaveCount(0);
    expect((await follow()).status).toBe(410);
  });
  await s.step("Attack: start the ended campaign through the API", "400: an ended campaign can't be started again; the link stays 410", async () => {
    const campaigns = (await (await apiAs(owner).get("/campaigns")).json()).data.campaigns as { id: string; refCode: string }[];
    const id = campaigns.find((campaign) => campaign.refCode === code)!.id;
    const res = await apiAs(owner).write("patch", `/campaigns/${id}/status`, { status: "active" });
    expect(res.status()).toBe(400);
    expect((await follow()).status).toBe(410);
    return `PATCH ${res.status()}`;
  });
  await owner.context.close();
  await buyer.context.close();
});

// ── 32. A campaign that sends buyers to a web page ──────────────────────────

test("32. Web page campaign", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "32", "A campaign whose destination is an outside https page (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const buyer = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA Web ${testInfo.project.name} ${ID}`;
  const destination = "https://example.com/palm-grove";
  let shortUrl = "";
  await s.step("Owner adds a Facebook campaign that sends buyers to a web page", "Saved; the summary shows the web address", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await page.goto("/campaigns/new");
    await field(page, "Campaign name").fill(name);
    await field(page, "Platform").selectOption({ label: "Facebook" });
    await field(page, "Send buyers to").selectOption({ label: "A web page" });
    await field(page, "Web address").fill(destination);
    await button(page, "Add campaign").click();
    await expect(heading1(page, name)).toBeVisible();
    await expect(region(page, "Summary")).toContainText(destination);
  }, { critical: true });
  await s.step("Add a link", "A short link", async () => {
    shortUrl = (await addLink(page, "Facebook post")).url;
    return shortUrl;
  });
  await s.step("A buyer opens the short link", "Sent on (302) to the web page; the click is counted", async () => {
    const { status, sentTo } = await openShortLink(buyer.page, shortUrl);
    expect(status).toBe(302);
    expect(sentTo).toBe(destination);
    await page.reload();
    await expect(region(page, "Summary")).toContainText("1 click");
    return `${status} to ${sentTo}`;
  });
  await owner.context.close();
  await buyer.context.close();
});

// ── 33. Home dashboard (P3-UI) ──────────────────────────────────────────────

const dashboardSection = (page: Page, name: string) => page.locator("section").filter({ has: page.getByRole("heading", { name, exact: true }) }).filter({ visible: true }).first();
const chip = (page: Page, label: string, count: number) =>
  page.getByRole("group", { name: "Show buyers" }).filter({ visible: true }).first().getByRole("button", { name: new RegExp(`^${label}\\s*${count}$`) });
const openHome = async (page: Page) => {
  await navTo(page, "Home");
  await expect(heading1(page, greeting())).toBeVisible();
  await expect(page.getByText("Loading your figures…")).toHaveCount(0);
};

test("33. Home dashboard", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "33", "The home dashboard: greeting, key numbers, needs attention and recent buyers, by role", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in the owner, Tunde and the Second Homes owner", "Each is greeted by first name for the time of day in Lagos", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(rep, REP1.email, REP1.firstName);
    await signInAs(other, SEEDED.owner2, "Ibrahim");
  }, { critical: true });
  await s.step("Owner opens Home", "Key numbers, Needs attention and Recent buyers from one dashboard request", async () => {
    // Signing in already landed on Home: come back to it from Buyers.
    await openBuyers(page);
    return timedScreen(page, async () => {
      await openHome(page);
      await expect(page.getByRole("list", { name: "Buyers by stage" }).filter({ visible: true }).first()).toBeVisible();
      await expect(dashboardSection(page, "Needs attention")).toBeVisible();
      await expect(page.getByRole("list", { name: "Recent buyers" }).filter({ visible: true }).first().getByRole("listitem").first()).toBeVisible();
    }, /^GET \/dashboard /);
  });
  await s.step("Owner reads Needs attention", "Overdue next actions and unassigned buyers, each naming a buyer", async () => {
    const attention = dashboardSection(page, "Needs attention");
    await expect(attention.getByRole("heading", { name: /Overdue next actions/ })).toBeVisible();
    await expect(attention.getByRole("heading", { name: /Unassigned buyers/ })).toBeVisible();
    for (const list of [/Overdue next actions/, /Unassigned buyers/]) {
      await expect(attention.getByRole("list", { name: list }).getByRole("link").first()).toBeVisible();
    }
  });
  await s.step("Tap the Negotiation count", "Buyers filtered to Negotiation; the row count matches the dashboard", async () => {
    const link = page.getByRole("list", { name: "Buyers by stage" }).filter({ visible: true }).first().getByRole("link", { name: /^Negotiation/ });
    const count = Number((await link.innerText()).replace(/\D/g, ""));
    await link.click();
    await expect(page).toHaveURL(/\/buyers\?stage=negotiation/);
    await expect(chip(page, "Negotiation", count)).toHaveAttribute("aria-pressed", "true");
    await expect(buyerRows(page).getByRole("listitem")).toHaveCount(count);
    return `${count} on the dashboard, ${count} rows`;
  });
  await s.step("Back on Home, tap New buyers this month", "Buyers whose first enquiry is this month, with a removable filter chip", async () => {
    await openHome(page);
    await page.getByRole("link", { name: /New buyers this month/ }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/buyers\?enquiredFrom=/);
    await expect(page.getByText(/First enquiry since/).filter({ visible: true }).first()).toBeVisible();
  });
  await s.step("Back on Home, tap Inspections this week", "The Inspections page", async () => {
    await openHome(page);
    await page.getByRole("link", { name: /Inspections this week/ }).filter({ visible: true }).first().click();
    await expect(heading1(page, "Inspections")).toBeVisible();
  });
  await s.step("Back on Home, tap an overdue buyer", "That buyer's page", async () => {
    await openHome(page);
    const item = dashboardSection(page, "Needs attention").getByRole("list", { name: /Overdue next actions/ }).getByRole("link").first();
    const name = (await item.locator("span").first().innerText()).trim();
    await item.click();
    await expect(heading1(page, name)).toBeVisible();
    return name;
  });
  await s.step("Tunde opens Home", "Only his own buyers: no Unassigned list, no assignee column, and the stage total matches his Buyers list", async () => {
    await openHome(rep.page);
    const total = Number((await rep.page.getByRole("link", { name: /^Buyers by stage/ }).filter({ visible: true }).first().innerText()).replace(/\D/g, ""));
    await expect(dashboardSection(rep.page, "Needs attention").getByRole("heading", { name: /Unassigned buyers/ })).toHaveCount(0);
    await expect(rep.page.getByText("Ngozi Eze").filter({ visible: true })).toHaveCount(0);
    await openBuyers(rep.page);
    await expect(chip(rep.page, "All", total)).toBeVisible();
    return `${total} buyers`;
  });
  await s.step("Second Homes owner opens Home", "None of Demo Estates' buyers appear", async () => {
    await openHome(other.page);
    for (const name of [SEEDED_BUYERS.completed, SEEDED_BUYERS.rep2Scheduled, SEEDED_BUYERS.rep1Scheduled]) {
      await expect(other.page.getByText(name).filter({ visible: true })).toHaveCount(0);
    }
  });
  await owner.context.close();
  await rep.context.close();
  await other.context.close();
});
