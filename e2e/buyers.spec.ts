import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, SEEDED, signIn, greeting, openMenu, clearServerFaults, setServerFaults } from "./helpers";

dropReadsAtEnd(test);

// Phase 3 "done when" (§13, with Q32 followed strictly): a sales rep adds a
// buyer on a phone and moves them through every stage set by hand, Enquiry
// to Negotiation, then Lost with a reason. Purchased, Paying instalments and
// Fully paid follow a sale (Phase 4) and are never offered here.

const api = (path: string) => `${E2E.apiUrl}/api/v1${path}`;
// A Nigerian mobile number no other test uses, as a rep would type it.
const localPhone = () => `0803${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
const e164 = (local: string) => `+234${local.slice(1)}`;
const card = (page: Page, title: string) => page.getByRole("region", { name: title });

const addBuyer = async (page: Page, name: string, phone: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Instagram" });
  await page.getByRole("button", { name: "Add buyer" }).click();
};

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

test("a sales rep adds a buyer on a phone and moves them from Enquiry to Negotiation, then to Lost", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.rep);
  const name = `Amaka Obi ${Date.now()}`;
  const phone = localPhone();

  // The rep's menu has Buyers.
  await page.goto("/buyers");
  await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();

  await addBuyer(page, name, phone);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page).toHaveURL(/\/buyers\/[a-f0-9]{24}$/);
  await expect(page.getByText("+234 803", { exact: false }).first()).toBeVisible();
  await expect(card(page, "Assigned to")).toContainText("Assigned to you.");
  await expect(page.getByRole("link", { name: "Call" })).toHaveAttribute("href", `tel:${e164(phone)}`);
  await expect(page.getByRole("link", { name: "WhatsApp", exact: true })).toHaveAttribute("href", `https://wa.me/${e164(phone).slice(1)}`);

  const stage = card(page, "Stage");
  const moveTo = stage.getByLabel("Move to");
  // Sale stages are never offered (Q32).
  for (const saleStage of ["Purchased", "Paying instalments", "Fully paid"]) {
    await expect(moveTo.locator("option", { hasText: saleStage })).toHaveCount(0);
  }

  const path = ["Contacted", "Qualified", "Inspection scheduled", "Inspection completed", "Negotiation"];
  for (const next of path) {
    // "Move to" already points at the next stage.
    await expect(moveTo.locator("option:checked")).toHaveText(next);
    await stage.getByRole("button", { name: "Move" }).click();
    await expect(page.locator("header").getByText(next, { exact: true }).filter({ visible: true })).toBeVisible();
    await expect(card(page, "Timeline").getByText(new RegExp(`to ${next}$`)).first()).toBeVisible();
  }

  // Lost needs a reason.
  await moveTo.selectOption({ label: "Lost" });
  await stage.getByRole("button", { name: "Move" }).click();
  await expect(stage.getByRole("alert")).toContainText("Please choose why the buyer was lost.");
  await stage.getByLabel("Why was the buyer lost?").selectOption({ label: "Price" });
  await stage.getByLabel("Note (optional)").fill("Wanted a smaller plot");
  await stage.getByRole("button", { name: "Move" }).click();
  await expect(page.locator("header").getByText("Lost", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(stage).toContainText("Price · Wanted a smaller plot");
  const timeline = card(page, "Timeline");
  await expect(timeline.getByText("Moved from Negotiation to Lost")).toBeVisible();
  await expect(timeline.getByText("Reason: Price")).toBeVisible();
  await expect(timeline.getByRole("listitem")).toHaveCount(path.length + 2);

  // The list: the Lost chip finds them; search by number too.
  await openMenu(page, "Buyers");
  await page.getByLabel("Search by name or phone number").filter({ visible: true }).fill(phone);
  const rows = page.getByRole("list", { name: "Buyers" });
  await expect(rows.getByRole("listitem")).toHaveCount(1);
  await expect(rows).toContainText(name);
  await expect(rows).toContainText("Lost");
});

test("the same number is stopped and shows whose it is; the same name only warns (Q34)", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  const name = `Tunde Bello ${Date.now()}`;
  const phone = localPhone();
  await addBuyer(page, name, phone);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const firstUrl = page.url();

  // Same number, typed differently.
  await addBuyer(page, "Someone Else", `+234 ${phone.slice(1, 4)} ${phone.slice(4)}`);
  const duplicate = page.getByRole("alert").filter({ hasText: "This phone number already belongs to a buyer." });
  await expect(duplicate).toBeVisible();
  await duplicate.getByRole("link", { name: /Open/ }).click();
  await expect(page).toHaveURL(firstUrl);

  // Same name, new number: a warning, then "Add anyway" makes a second buyer.
  await addBuyer(page, name.toUpperCase(), localPhone());
  const similar = page.getByRole("alert").filter({ hasText: "A buyer with the same name already exists." });
  await expect(similar).toBeVisible();
  await similar.getByRole("button", { name: "Add anyway" }).click();
  await expect(page.getByRole("heading", { level: 1, name: name.toUpperCase() })).toBeVisible();
  expect(page.url()).not.toBe(firstUrl);
});

test("switches: AI follow-ups start off and toggle; payment reminders wait for a sale", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await addBuyer(page, `Kemi Ade ${Date.now()}`, localPhone());
  const switches = card(page, "Automation");
  const ai = switches.getByRole("switch", { name: "AI sales follow-ups" });
  const reminders = switches.getByRole("switch", { name: "Payment reminders" });
  await expect(ai).toHaveAttribute("aria-checked", "false");
  await expect(reminders).toBeDisabled();
  await ai.click();
  await expect(ai).toHaveAttribute("aria-checked", "true");
  await expect(card(page, "Timeline").getByText("AI sales follow-ups turned on")).toBeVisible();
  await ai.click();
  await expect(ai).toHaveAttribute("aria-checked", "false");
});

test("a rep adds a note, logs a call that moves last contact, and hides their own note", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await addBuyer(page, `Bisi Okon ${Date.now()}`, localPhone());
  const timeline = card(page, "Timeline");
  const composer = timeline.getByRole("group", { name: "Add to the timeline" });

  // A note.
  await composer.getByRole("button", { name: "Note" }).click();
  await timeline.getByLabel("Note", { exact: true }).fill("Prefers a call after 5pm.\nAsked about the C of O.");
  await timeline.getByRole("button", { name: "Add note" }).click();
  const notes = timeline.getByRole("listitem").filter({ hasText: "Prefers a call after 5pm." });
  await expect(notes).toHaveCount(1);
  await expect(notes).toContainText("Asked about the C of O.");

  // A call, 12 minutes long, answered.
  await composer.getByRole("button", { name: "Call" }).click();
  await timeline.getByLabel("Who called?").selectOption({ label: "I called them" });
  await timeline.getByLabel("How did it go?").selectOption({ label: "Answered" });
  await timeline.getByLabel("Length in minutes (optional)").fill("12");
  await timeline.getByLabel("What was said (optional)").fill("Will visit on Saturday");
  await timeline.getByRole("button", { name: "Log call" }).click();
  const calls = timeline.getByRole("listitem").filter({ hasText: "I called them · Answered · 12 min" });
  await expect(calls).toHaveCount(1);
  await expect(calls).toContainText("Will visit on Saturday");
  await expect(card(page, "Details")).toContainText("Last contact");

  // Hide the note: it goes, and the timeline says a note was hidden.
  page.once("dialog", (dialog) => dialog.accept());
  await notes.getByRole("button", { name: /^Hide/ }).click();
  await expect(notes).toHaveCount(0);
  await expect(timeline.getByText("A note was hidden")).toBeVisible();
});

test("a rep only sees their own buyers; the Owner/Admin assigns and sees everyone", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const name = `Chidi Nwosu ${Date.now()}`;
  await addBuyer(page, name, localPhone());
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const buyerUrl = page.url();
  const assignment = card(page, "Assigned to");
  await assignment.getByLabel("Assign to").selectOption({ label: "Ngozi Eze" });
  await assignment.getByRole("button", { name: "Assign" }).click();
  await expect(card(page, "Timeline").getByText("Assigned to Ngozi Eze")).toBeVisible();

  // rep1 can't open it, and doesn't see it in their list.
  const repContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const rep = await repContext.newPage();
  await signedIn(rep, SEEDED.rep);
  await rep.goto(buyerUrl);
  await expect(rep.getByRole("alert").filter({ hasText: "Buyer not found." })).toBeVisible();
  await expect(rep.getByRole("heading", { level: 1, name })).toHaveCount(0);
  await rep.goto("/buyers");
  // The visible one: React holds the streamed list hidden for a moment (doc 10 §8).
  await rep.getByLabel("Search by name or phone number").filter({ visible: true }).fill(name);
  await expect(rep.getByText(/No buyer matches/)).toBeVisible();
  await repContext.close();
});

test("300 buyers: the first page loads quickly, Show more pages on, and search finds one", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await signedIn(page, SEEDED.owner);
  const batchTag = `Many${Date.now().toString(36)}`;
  const total = 300;
  for (let start = 0; start < total; start += 25) {
    const batch = Array.from({ length: Math.min(25, total - start) }, (_, offset) =>
      page.request.post(api("/buyers"), {
        headers: { "Idempotency-Key": crypto.randomUUID() },
        data: { name: `${batchTag} Buyer ${start + offset + 1}`, phone: localPhone(), source: "referral", confirmSimilar: true },
      })
    );
    for (const res of await Promise.all(batch)) expect(res.status()).toBe(201);
  }

  const started = Date.now();
  await page.goto("/buyers");
  const rows = page.getByRole("list", { name: "Buyers" });
  await expect(rows.getByRole("listitem")).toHaveCount(50, { timeout: 30_000 });
  const loadMs = Date.now() - started;
  testInfo.annotations.push({ type: "load time", description: `first 50 of ${total}+ buyers in ${loadMs} ms` });
  console.log(`first 50 of ${total}+ buyers shown in ${loadMs} ms`);
  expect(loadMs).toBeLessThan(4_000);

  await page.getByRole("button", { name: "Show more" }).click();
  await expect(rows.getByRole("listitem")).toHaveCount(100);

  await page.getByLabel("Search by name or phone number").filter({ visible: true }).fill(`${batchTag} Buyer 147`);
  await expect(rows.getByRole("listitem")).toHaveCount(1);
  await rows.getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1, name: `${batchTag} Buyer 147` })).toBeVisible();
});

test("a slow first page arriving after a search doesn't replace the search's answer", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  // Doc 10 §8: the web server reads the first page now. Its read fails here
  // (test-support switch), so the browser reads the first page as before,
  // and that is the read held back below.
  await setServerFaults(page.request, [{ path: "/buyers", status: 503 }]);
  // The unfiltered first page is held back until the search has answered.
  let releaseFirst: () => void = () => undefined;
  const firstHeld = new Promise<void>((resolve) => (releaseFirst = resolve));
  await page.route(
    (url) => url.pathname === "/api/v1/buyers" && !url.searchParams.has("search"),
    async (route) => {
      await firstHeld;
      await route.continue();
    },
    { times: 1 }
  );
  await page.goto("/buyers");
  await page.getByLabel("Search by name or phone number").filter({ visible: true }).fill("Nobody By This Name");
  await expect(page.getByText("No buyer matches “Nobody By This Name”.")).toBeVisible();
  const lateFirst = page.waitForResponse((res) => res.url().includes("/api/v1/buyers") && !res.url().includes("search="));
  releaseFirst();
  await lateFirst;
  await page.waitForTimeout(300);
  await expect(page.getByText("No buyer matches “Nobody By This Name”.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Buyers" })).toHaveCount(0);
});

test("a campaign with a rep puts that rep in the assignee picker; the owner can change it (Q33)", async ({ page }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const campaign = `Billboard ${Date.now()}`;
  await page.goto("/campaigns/new");
  await page.getByLabel("Campaign name").fill(campaign);
  await page.getByLabel("Platform").selectOption({ label: "TikTok" });
  await page.getByLabel("WhatsApp number").fill("0803 100 2000");
  await page.getByLabel("New buyers go to (optional)").selectOption({ label: "Tunde Bello" });
  await page.getByRole("button", { name: "Add campaign" }).click();
  await expect(page.getByRole("heading", { level: 1, name: campaign })).toBeVisible();
  const code = (await page.getByText(/^TK-\d{2,}$/).filter({ visible: true }).innerText()).trim();

  const name = `Campaign Lead ${Date.now()}`;
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "TikTok" });
  const assignee = page.getByLabel("Assign to");
  await expect(assignee.locator("option:checked")).toHaveText("Me");
  await page.getByText("More details").click();
  await page.getByLabel("Campaign (optional)").selectOption({ label: `${campaign} (${code})` });
  // The campaign's rep is chosen, and the owner is told why.
  await expect(assignee.locator("option:checked")).toHaveText("Tunde Bello");
  await expect(page.getByText("Tunde Bello runs this campaign, so they're chosen; you can change it.")).toBeVisible();
  // A pick by hand holds…
  await assignee.selectOption({ label: "Ngozi Eze" });
  await expect(assignee.locator("option:checked")).toHaveText("Ngozi Eze");
  await expect(page.getByText(/runs this campaign/)).toHaveCount(0);
  // …and going back to the rep is one choice away.
  await assignee.selectOption({ label: "Tunde Bello" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(card(page, "Assigned to")).toContainText("Tunde Bello");
  await expect(card(page, "Campaign")).toContainText(campaign);
});

// UI-M B4: each field shows an example starting "e.g.", its label stays
// visible above it, and the phone example comes from the market file.
test("the add-buyer form shows e.g. examples under visible labels", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
  await page.goto("/buyers/new");
  const name = page.getByLabel("Full name");
  await expect(name).toHaveAttribute("placeholder", "e.g. Amaka Okafor");
  await expect(page.locator("label", { hasText: "Full name" })).toBeVisible();
  await expect(page.getByLabel("Phone number")).toHaveAttribute("placeholder", "e.g. 0803 555 0100");
  await name.fill("Typed");
  await expect(page.locator("label", { hasText: "Full name" })).toBeVisible();
});

// Walkthrough bug (11 December, Part B): the stage shows at once, but the
// server's answer then reset "Move to" to its own suggestion, replacing the
// stage the rep had chosen meanwhile, and the next Move went to the wrong one.
test("a stage chosen while the previous move is saving is kept", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.rep);
  const name = `QA Quick Mover ${Date.now()}`;
  await addBuyer(page, name, localPhone());
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const stage = card(page, "Stage");
  const moveTo = stage.getByLabel("Move to");
  // A slow connection: each move takes two seconds to be saved.
  await page.route("**/api/v1/buyers/*/stage", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    await route.continue().catch(() => undefined);
  });
  await moveTo.selectOption({ label: "Contacted" });
  await stage.getByRole("button", { name: "Move" }).click();
  await expect(page.locator("header").getByText("Contacted", { exact: true }).filter({ visible: true })).toBeVisible();
  // Chosen while Contacted is still saving.
  await moveTo.selectOption({ label: "Negotiation" });
  await expect(page.getByText("Moved to Contacted.")).toBeVisible({ timeout: 10_000 });
  await expect(moveTo.locator("option:checked")).toHaveText("Negotiation");
  await stage.getByRole("button", { name: "Move" }).click();
  await expect(page.getByText("Moved to Negotiation.")).toBeVisible({ timeout: 10_000 });
  await expect(page.locator("header").getByText("Negotiation", { exact: true }).filter({ visible: true })).toBeVisible();
});

// Walkthrough bug (11 December, Part B): two notes added one after the
// other, then Hide on the first, without reloading the page.
test("a note added just before another can be hidden at once", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await addBuyer(page, `QA Two Notes ${Date.now()}`, localPhone());
  const timeline = card(page, "Timeline");
  const composer = timeline.getByRole("group", { name: "Add to the timeline" });
  // A slow connection: each note takes two seconds to be saved.
  await page.route("**/api/v1/buyers/*/notes", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    await route.continue().catch(() => undefined);
  });
  for (const text of ["Wrong number written here.", "Wants a corner plot."]) {
    await composer.getByRole("button", { name: "Note" }).click();
    await timeline.getByLabel("Note", { exact: true }).fill(text);
    await timeline.getByRole("button", { name: "Add note" }).click();
    await expect(timeline.getByRole("listitem").filter({ hasText: text })).toHaveCount(1);
  }
  const first = timeline.getByRole("listitem").filter({ hasText: "Wrong number written here." });
  page.once("dialog", (dialog) => dialog.accept());
  await first.getByRole("button", { name: /^Hide/ }).click({ timeout: 10_000 });
  await expect(first).toHaveCount(0);
  await expect(timeline.getByText("A note was hidden")).toBeVisible();
  await expect(timeline.getByRole("listitem").filter({ hasText: "Wants a corner plot." })).toHaveCount(1);
});

// Walkthrough bug (11 December, Part B): notes added while the timeline was
// still loading vanished when it arrived (they were saved, but not shown).
test("notes added while the timeline is still loading stay on it", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  // A slow connection: the timeline is read at once but takes four seconds
  // to arrive. The web server's read of the new buyer's page fails first
  // (doc 10 §8), so the browser reads the timeline, slowly, as before.
  await setServerFaults(page.request, [{ path: "/buyers/*", status: 503 }]);
  await page.route("**/api/v1/buyers/*/timeline**", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    await route.fulfill({ response }).catch(() => undefined);
  });
  await addBuyer(page, `QA Early Notes ${Date.now()}`, localPhone());
  const timeline = card(page, "Timeline");
  const composer = timeline.getByRole("group", { name: "Add to the timeline" });
  for (const text of ["Wrong number written here.", "Wants a corner plot."]) {
    await composer.getByRole("button", { name: "Note" }).click();
    await timeline.getByLabel("Note", { exact: true }).fill(text);
    await timeline.getByRole("button", { name: "Add note" }).click();
  }
  // Once the timeline has arrived, both notes are still there, saved.
  await expect(timeline.getByText("Buyer added at Enquiry")).toBeVisible({ timeout: 15_000 });
  for (const text of ["Wrong number written here.", "Wants a corner plot."]) {
    await expect(timeline.getByRole("listitem").filter({ hasText: text })).toHaveCount(1);
  }
  await expect(timeline.getByText("Saving…")).toHaveCount(0);
  await clearServerFaults(page.request);
});
