import fs from "node:fs";
import path from "node:path";
import { Browser, expect, Locator, Page, test } from "@playwright/test";
import { alert, apiAs, navTo, newPerson, notice, Person, resetResults, runId, Scenario, seedPassword, SEEDED, greeting } from "./support";
import { WALKTHROUGH } from "./walkthrough.config";

// Phase 5a walkthrough: Estapath AI's foundation, as the Owner/Admin, a
// sales rep and another company. Runs after phase-4.spec.ts on the same
// stack; numbering carries on from it. The stack runs the fake AI provider
// (docker-compose sets AI_PROVIDER=fake): no call leaves the machine.
//
// Each project (phone, desktop) works on its own QA estate ("QA AI …",
// removed by the walkthrough reset with its suggestions). Seeded estates,
// sales and payments are only read.
test.describe.configure({ mode: "serial" });

const ID = runId();
const PHASE = 5;
const PLAN = "QA Outright";
const OWNER = { email: SEEDED.owner, firstName: "Adaeze" };
const REP = { email: SEEDED.rep, firstName: "Tunde" };
const OTHER = { email: SEEDED.owner2, firstName: "Ibrahim" };
const SWITCH = "Estapath AI for this estate";

// The Nigerian market's six questions (config/markets/NG.json).
const REQUIRED_QUESTIONS = [
  "Is any part of the land under government acquisition?",
  "What title does the estate have, and when will I get my documents?",
  "Are there fees on top of the price (survey, legal, development, documentation)?",
  "When can I start building, and is there a deadline to build?",
  "When and how will my plot be allocated?",
  "Will I get a survey plan, and is it included in the price?",
];

// Shared by the scenarios of one project.
const state: { estate?: string; estateId?: string } = {};

// ── Screen helpers (what a user does) ───────────────────────────────────────

const field = (scope: Page | Locator, label: string) => scope.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const form = (page: Page, name: string) => page.getByRole("form", { name }).filter({ visible: true }).first();
const region = (page: Page, name: string) => page.getByRole("region", { name }).filter({ visible: true }).first();
const heading1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).filter({ visible: true }).first();
const seeText = (page: Page | Locator, text: string | RegExp) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
const aiSwitch = (page: Page) => page.getByRole("switch", { name: SWITCH }).filter({ visible: true }).first();
const checklist = (page: Page) => page.getByRole("list", { name: "What Estapath AI needs" }).filter({ visible: true }).first();
const pending = (page: Page) => page.getByRole("list", { name: "Suggestions to decide" }).filter({ visible: true }).first();

const signInAs = async (person: Person, who: { email: string; firstName: string }) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(who.email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(seedPassword());
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(heading1(page, greeting(who.firstName))).toBeVisible();
};

const openTab = async (page: Page, label: string) => {
  const tabs = page.getByRole("navigation", { name: "Estate sections" });
  await tabs.getByRole("link", { name: label, exact: true }).click();
  await expect(tabs.getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
};

const openEstate = async (page: Page, name: string) => {
  await navTo(page, "Estates");
  await expect(heading1(page, "Estates")).toBeVisible();
  await page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name }).first().click();
  await expect(heading1(page, name)).toBeVisible();
};

const openAi = async (page: Page) => {
  await openTab(page, "Estapath AI");
  await expect(aiSwitch(page)).toBeVisible();
};

// Approves the open draft from the Property information tab.
const approveDraft = async (page: Page, version: number) => {
  await button(region(page, `Draft version ${version}`), "Review and approve").click();
  await button(region(page, `Review draft version ${version}`), "Approve this version").click();
  await expect(region(page, `Approved version ${version}`)).toBeVisible();
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 50. Switching on is refused while information is missing ────────────────

test("50. AI refused while incomplete", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "50", "Estapath AI can't be switched on while information is missing (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  state.estate = `QA AI ${testInfo.project.name} ${ID}`;

  await s.step("Sign in and add a QA estate", "The new estate's page", async () => {
    await signInAs(owner, OWNER);
    await page.goto("/estates/new");
    await field(page, "Estate name").fill(state.estate!);
    await field(page, "State or region").selectOption("Lagos");
    await field(page, "City or town").fill("Epe");
    await field(page, "Area").fill("Itoikin");
    await button(page, "Add estate").click();
    await expect(heading1(page, state.estate!)).toBeVisible();
    state.estateId = page.url().split("/estates/")[1]?.split(/[/?#]/)[0];
  }, { critical: true });

  await s.step("Add a payment plan: outright", "Listed under Payment plans", async () => {
    await openTab(page, "Payment plans");
    await button(page, "Add plan").click();
    const add = form(page, "Add a payment plan");
    await field(add, "Plan name").fill(PLAN);
    await field(add, "Deposit (%)").fill("100");
    await field(add, "Number of monthly instalments").fill("0");
    await button(add, "Add plan").click();
    await expect(add).toHaveCount(0);
    await seeText(page.getByRole("list", { name: "Payment plans" }), PLAN);
  }, { critical: true });

  await s.step("Write and approve the first version: price, plan, title, inspection, location", "Approved version 1", async () => {
    await openTab(page, "Property information");
    await button(page, "Write the information").click();
    const editor = form(page, "Edit draft version 1");
    await button(editor, "Add price").click();
    const price = editor.getByRole("group", { name: "Price 1" });
    await field(price, "Size").fill("500 sqm");
    await field(price, "Price (NGN)").fill("12000000");
    await button(editor, "Add payment plan").click();
    await field(editor.getByRole("group", { name: "Payment plan 1" }), "Plan").selectOption({ label: PLAN });
    await button(editor, "Add title document").click();
    await field(editor.getByRole("group", { name: "Title document 1" }), "Document").selectOption({ label: "Excision" });
    await field(editor.getByRole("group", { name: "Title document 1" }), "Status").selectOption({ label: "Obtained" });
    await editor.getByRole("group", { name: "Inspection days" }).getByLabel("Saturday").check();
    await field(editor, "Times").fill("10am to 2pm");
    await field(editor, "How to describe the location").fill("Ten minutes from Epe roundabout; turn right at the market.");
    await button(editor, "Save draft").click();
    await approveDraft(page, 1);
  }, { critical: true });

  await s.step("Open the estate's Estapath AI tab", "Switch off and disabled; AI not active: 8 items missing (2 for what's included and fees, 6 questions)", async () => {
    await openAi(page);
    await expect(aiSwitch(page)).toBeDisabled();
    await expect(aiSwitch(page)).toHaveAttribute("aria-checked", "false");
    await seeText(page, "AI not active: 8 items missing");
    await seeText(page, "Add the missing information below and approve it to switch the AI on.");
  });

  await s.step("Read what the AI needs", "What's included and fees, and the six buyer questions, marked Missing with links", async () => {
    const list = checklist(page);
    const included = list.locator("li").filter({ hasText: "What's included and extra fees" }).first();
    await expect(included).toContainText("Missing");
    await expect(included).toContainText("List what the price includes.");
    await expect(included.getByRole("link", { name: "Add what's included and extra fees" })).toBeVisible();
    const questions = list.locator("li").filter({ hasText: "Answers to common buyer questions" }).first();
    for (const question of REQUIRED_QUESTIONS) await expect(questions).toContainText(question);
    await expect(list.locator("li").filter({ hasText: "Price and payment plans" }).first()).toContainText("Done");
  });

  await s.step("Ask the API to switch it on anyway", "Refused (409) with the same missing items", async () => {
    const res = await apiAs(owner).write("patch", `/ai/estates/${state.estateId}`, { enabled: true });
    expect(res.status()).toBe(409);
    const body = await res.json();
    expect(body.data.readiness.missingCount).toBe(8);
    expect(body.data.readiness.missing).toHaveLength(2);
    return `409: ${body.description}`;
  });
  await s.shot(page, "ai-refused");
  await owner.context.close();
});

// ── 51. Fill the missing items through the screens, then switch on ──────────

test("51. Complete and switch on", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "51", "Fill the missing items from the AI's links and switch Estapath AI on (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the estate's Estapath AI tab", "8 items missing", async () => {
    await signInAs(owner, OWNER);
    await openEstate(page, state.estate!);
    await openAi(page);
    await seeText(page, "AI not active: 8 items missing");
  }, { critical: true });

  await s.step("Follow Add what's included and extra fees", "A new draft opens at What's included", async () => {
    await checklist(page).getByRole("link", { name: "Add what's included and extra fees" }).click();
    await expect(page).toHaveURL(/\/information\?edit=included/);
    await expect(form(page, "Edit draft version 2")).toBeVisible();
    await expect(page.locator("#info-edit-included :focus")).toHaveCount(1);
  });

  await s.step("Tick No extra fees together with a fee", "Refused: fees or the tick, not both", async () => {
    const editor = form(page, "Edit draft version 2");
    await button(editor, "Add extra fee").click();
    const fee = editor.getByRole("group", { name: "Extra fee 1" });
    await field(fee, "Fee").fill("Survey");
    await field(fee, "Amount (NGN)").fill("150000");
    await field(editor, "No extra fees: the price is all a buyer pays").check();
    await button(editor, "Save draft").click();
    await expect(alert(page)).toBeVisible();
    await button(fee, "Remove").click();
    return `Message: ${await alert(page).innerText()}`;
  });

  await s.step("Add what's included, keep No extra fees, answer the six questions; save", "Draft version 2 saved", async () => {
    const editor = form(page, "Edit draft version 2");
    await button(editor.locator("#info-edit-included"), "Add item").click();
    await field(editor.getByRole("group", { name: "Included 1" }), "Included").fill("Survey plan and perimeter fence");
    await expect(field(editor, "No extra fees: the price is all a buyer pays")).toBeChecked();
    for (const [index, question] of REQUIRED_QUESTIONS.entries()) await field(editor, question).fill(`QA answer ${index + 1}: confirmed by the office.`);
    await button(editor, "Save draft").click();
    await expect(region(page, "Draft version 2")).toBeVisible();
  });

  await s.step("Review and approve version 2", "Approved version 2 lists what's included and no extra fees", async () => {
    await approveDraft(page, 2);
    await expect(region(page, "Approved version 2")).toContainText("Survey plan and perimeter fence");
  });

  await s.step("Back on the AI tab", "AI ready · off; the switch can be used; every item Done", async () => {
    await openAi(page);
    await seeText(page, "AI ready · off");
    await expect(aiSwitch(page)).toBeEnabled();
    await expect(checklist(page).getByText("Missing", { exact: true })).toHaveCount(0);
  });

  await s.step("Switch Estapath AI on", "On; the violet AI ready badge in the estate's header", async () => {
    await aiSwitch(page).click();
    await expect(aiSwitch(page)).toHaveAttribute("aria-checked", "true");
    await seeText(page, "On: Estapath AI can work on this estate.");
    await seeText(page, "AI ready");
  });
  await s.shot(page, "ai-on");
  await owner.context.close();
});

// ── 52. Suggestions: accept, edit, reject; the usage screen ─────────────────

test("52. Suggest buyer questions", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "52", "Suggest buyer questions: accept, edit and reject, then AI usage (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the estate's Estapath AI tab", "AI on", async () => {
    await signInAs(owner, OWNER);
    await openEstate(page, state.estate!);
    await openAi(page);
    await expect(aiSwitch(page)).toHaveAttribute("aria-checked", "true");
  }, { critical: true });

  await s.step("Ask for buyer questions", "Three suggestions, each marked Suggested by Estapath AI", async () => {
    await button(page, "Suggest buyer questions").click();
    await expect(pending(page).getByRole("listitem")).toHaveCount(3);
    await expect(pending(page).getByText("Suggested by Estapath AI")).toHaveCount(3);
  });

  await s.step("Accept the first", "Added to the draft; two left", async () => {
    await button(pending(page).getByRole("listitem").first(), "Accept").click();
    await seeText(page, "Added to the draft.");
    await expect(pending(page).getByRole("listitem")).toHaveCount(2);
  });

  await s.step("Edit the next, then save and accept", "One left", async () => {
    await button(pending(page).getByRole("listitem").first(), "Edit").click();
    await field(pending(page), "Question").fill("Can I inspect on a weekday by appointment?");
    await button(pending(page), "Save and accept").click();
    await expect(pending(page).getByRole("listitem")).toHaveCount(1);
  });

  await s.step("Reject the last", "Nothing waiting", async () => {
    await button(pending(page).getByRole("listitem").first(), "Reject").click();
    await seeText(page, "No suggestions waiting. Ask Estapath AI for some.");
  });

  await s.step("Open the draft", "The two accepted questions are in draft version 3, unanswered", async () => {
    await openTab(page, "Property information");
    const draft = region(page, "Draft version 3");
    await expect(draft).toBeVisible();
    await button(draft, "Continue editing").click();
    const editor = form(page, "Edit draft version 3");
    const accepted = editor.getByRole("group").filter({ has: page.getByLabel("Question", { exact: true }) });
    const asked = await accepted.getByLabel("Question", { exact: true }).evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value));
    expect(asked).toContain("Can I inspect on a weekday by appointment?");
    expect(asked).toHaveLength(2);
    await button(editor, "Cancel").click();
  });

  await s.step("Try to approve it unanswered", "Refused: answer the questions first", async () => {
    await button(region(page, "Draft version 3"), "Review and approve").click();
    await button(region(page, "Review draft version 3"), "Approve this version").click();
    await expect(alert(page)).toHaveText("2 questions have no answer yet. Answer them before approving.");
    const message = await alert(page).innerText();
    await button(region(page, "Review draft version 3"), "Back").click();
    return `Message: ${message}`;
  });

  await s.step("Open AI usage", "This month's spend of USD 25.00, the model per task, and the run on this estate", async () => {
    await navTo(page, "AI usage");
    await expect(heading1(page, "AI usage")).toBeVisible();
    await expect(page.getByRole("meter", { name: "Share of this month's allowance used" })).toBeVisible();
    await seeText(page, /of USD 25\.00$/);
    await seeText(page, "Claude Haiku 5.5");
    const runs = page.getByRole("list", { name: "Latest runs" });
    await expect(runs.locator("li").filter({ hasText: state.estate! }).first()).toContainText("Done");
  });
  await s.shot(page, "ai-usage");
  await owner.context.close();
});

// ── 53. Removing an item stops the AI ───────────────────────────────────────

test("53. AI becomes inactive", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "53", "Stop offering the only plan: warned first, then Estapath AI is inactive (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the estate's payment plans", "The plan is on offer", async () => {
    await signInAs(owner, OWNER);
    await openEstate(page, state.estate!);
    await openTab(page, "Payment plans");
    await seeText(page.getByRole("list", { name: "Payment plans" }), PLAN);
  }, { critical: true });

  await s.step("Stop offering it", "A warning says the AI would stop; after it, Not offered", async () => {
    let warning = "";
    page.once("dialog", (dialog) => void (warning = dialog.message()));
    const card = page.getByRole("list", { name: "Payment plans" }).locator("li").filter({ hasText: PLAN }).first();
    await button(card, "Stop offering").click();
    await expect(card).toContainText("Not offered");
    expect(warning).toContain("Estapath AI would stop working on this estate");
    return `Warning: ${warning}`;
  });

  await s.step("Open the AI tab", "On but not active: 1 item missing, with the notice", async () => {
    await openAi(page);
    await expect(aiSwitch(page)).toHaveAttribute("aria-checked", "true");
    await seeText(page, "AI not active: 1 item missing");
    await seeText(page, /Estapath AI is on but not active for/);
    await expect(checklist(page).locator("li").filter({ hasText: "Price and payment plans" }).first()).toContainText(`"${PLAN}" is no longer on offer`);
    await expect(button(page, "Suggest buyer questions")).toBeDisabled();
  });

  await s.step("Ask the API for suggestions anyway", "Refused (409); nothing sent to the AI", async () => {
    const res = await apiAs(owner).write("post", `/ai/estates/${state.estateId}/suggest-questions`);
    expect(res.status()).toBe(409);
    return `409: ${(await res.json()).description}`;
  });

  await s.step("Estates list", "The estate's card shows AI not active", async () => {
    await navTo(page, "Estates");
    await expect(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: state.estate! }).first()).toContainText("AI not active: 1 item missing");
  });
  await s.shot(page, "ai-inactive");
  await owner.context.close();
});

// ── 54. A rep can't change AI settings ──────────────────────────────────────

test("54. Rep and AI settings", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "54", "A sales rep sees Estapath AI's state but can't change it", PHASE);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;

  await s.step("Sign in as a rep and open the estate's AI tab", "The switch is disabled with a note", async () => {
    await signInAs(rep, REP);
    await openEstate(page, state.estate!);
    await openAi(page);
    await expect(aiSwitch(page)).toBeDisabled();
    await seeText(page, "Only an Owner or Admin can switch Estapath AI on or off.");
    await expect(page.getByRole("button", { name: "Suggest buyer questions" })).toHaveCount(0);
  }, { critical: true });

  await s.step("Switch it off through the API", "Refused (403)", async () => {
    const res = await apiAs(rep).write("patch", `/ai/estates/${state.estateId}`, { enabled: false });
    expect(res.status()).toBe(403);
  });
  await s.step("Ask for suggestions through the API", "Refused (403)", async () => {
    const res = await apiAs(rep).write("post", `/ai/estates/${state.estateId}/suggest-questions`);
    expect(res.status()).toBe(403);
  });
  await s.step("Read AI usage through the API", "Refused (403)", async () => {
    expect((await apiAs(rep).get("/ai/usage")).status()).toBe(403);
  });
  await s.step("Look for AI usage in the menu", "Not offered to a rep", async () => {
    const res = await apiAs(rep).get("/ai/suggestions");
    expect(res.status()).toBe(403);
    await page.goto("/settings/ai-usage");
    await expect(page.getByRole("meter")).toHaveCount(0);
  });
  await s.shot(page, "rep-ai");
  await rep.context.close();
});

// ── 55. Another company sees nothing ────────────────────────────────────────

test("55. Another company", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "55", "Another company's owner sees none of this estate's AI", PHASE);
  const other = await newPerson(browser, testInfo);
  const { page } = other;

  await s.step("Sign in as Second Homes' owner", "Their dashboard", () => signInAs(other, OTHER), { critical: true });
  await s.step("Open the estate's AI by its address", "Not found", async () => {
    await page.goto(`/estates/${state.estateId}/ai`);
    await expect(aiSwitch(page)).toHaveCount(0);
  });
  await s.step("Read its AI status, impact and suggestions through the API", "404, 404 and an empty list", async () => {
    expect((await apiAs(other).get(`/ai/estates/${state.estateId}`)).status()).toBe(404);
    expect((await apiAs(other).get(`/ai/estates/${state.estateId}/impact?change=archive_estate`)).status()).toBe(404);
    const list = await apiAs(other).get(`/ai/suggestions?estateId=${state.estateId}`);
    const suggestions = list.status() === 200 ? (await list.json()).data.suggestions : [];
    expect(suggestions).toEqual([]);
  });
  await s.step("Switch it on and ask for suggestions through the API", "404 both times", async () => {
    expect((await apiAs(other).write("patch", `/ai/estates/${state.estateId}`, { enabled: true })).status()).toBe(404);
    expect((await apiAs(other).write("post", `/ai/estates/${state.estateId}/suggest-questions`)).status()).toBe(404);
  });
  await s.step("Open their own AI usage", "Their own allowance; no run on the QA estate", async () => {
    await navTo(page, "AI usage");
    await expect(heading1(page, "AI usage")).toBeVisible();
    await expect(page.getByText(state.estate!)).toHaveCount(0);
  });
  await s.shot(page, "other-company-ai");
  await other.context.close();
});

// ═══ 10 December: estate photos, video links and the estate page ═══════════
//
// Each project works on its own QA estate ("QA Page …", removed by the
// walkthrough reset with its photos, shares, visits and campaign). The
// company's WhatsApp number is set on the seeded company (a setting, not
// money). Buyers are fresh phone browsers on slow 3G with no session.

const FIXTURES = path.join(__dirname, "../fixtures");
const fixture = (name: string) => path.join(FIXTURES, name);
const REP_NAME = "Tunde Bello";
const SCRIPT_CAPTION = "<img src=x onerror=alert(1)> Main gate";
const DRAFT_ONLY = "QA draft only: not approved wording";
const page5: { estate?: string; estateId?: string; url?: string; slug?: string; photoIds: string[]; campaign?: string; code?: string; shortUrl?: string; shareUrl?: string } = { photoIds: [] };

// Location and camera details: the EXIF block, its GPS pointer, XMP.
const EXIF = Buffer.from("Exif\0\0");
const hasGps = (bytes: Buffer) => bytes.includes(EXIF) && (bytes.includes(Buffer.from([0x88, 0x25])) || bytes.includes(Buffer.from([0x25, 0x88])));
const hasMetadata = (bytes: Buffer) => ["Exif", "EXIF", "XMP ", "ns.adobe.com/xap"].some((marker) => bytes.includes(Buffer.from(marker)));

// A buyer: a fresh phone (390×844, touch) on slow 3G in every pass, no session.
const newBuyerPhone = async (browser: Browser): Promise<Person> => {
  const context = await browser.newContext({ baseURL: WALKTHROUGH.appUrl, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...WALKTHROUGH.slow3g });
  page.once("close", () => void cdp.detach().catch(() => undefined));
  // A caption or title that ran as script would open a dialog.
  page.on("dialog", (dialog) => {
    void dialog.dismiss();
    throw new Error(`A dialog opened on the buyer's page: ${dialog.message()}`);
  });
  return { context, page };
};

// Opens an address and waits for the page's visit to be counted.
const openAndCount = async (buyer: Page, url: string) => {
  const counted = buyer.waitForResponse((res) => /\/public\/estate-pages\/[^/]+\/visits$/.test(res.url()) && res.request().method() === "POST", { timeout: 120_000 });
  const started = Date.now();
  await buyer.goto(url, { waitUntil: "commit" });
  await expect(buyer.getByRole("heading", { level: 1, name: page5.estate! })).toBeVisible({ timeout: 120_000 });
  const seconds = (Date.now() - started) / 1000;
  await buyer.waitForLoadState("load", { timeout: 120_000 });
  expect((await counted).status()).toBe(204);
  return seconds;
};

// Taps the page's WhatsApp button: the API counts the enquiry and redirects
// to WhatsApp, which points at this machine (walkthrough.config), so the step
// reads where the redirect sent the phone. Returns that address.
const tapWhatsApp = async (buyer: Page) => {
  const sent = buyer.waitForEvent("request", { predicate: (request) => request.url().startsWith("https://wa.me/"), timeout: 120_000 });
  await buyer.getByRole("link", { name: "Chat on WhatsApp" }).filter({ visible: true }).first().click();
  const request = await sent;
  expect((await request.redirectedFrom()?.response())?.status()).toBe(302);
  return new URL(request.url());
};

const pageTab = async (page: Page) => {
  await openTab(page, "Estate page");
  await expect(page.getByRole("heading", { level: 2, name: "Estate page" })).toBeVisible();
};

// ── 56. Photos and video links ──────────────────────────────────────────────

test("56. Photos and video links", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "56", "Upload estate photos and add video links; location removed, wrong files and sites refused (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  page5.estate = `QA Page ${testInfo.project.name} ${ID}`;
  page5.photoIds = [];

  await s.step("Sign in and save the company's WhatsApp number", "WhatsApp number saved.", async () => {
    await signInAs(owner, OWNER);
    await navTo(page, "Company");
    await field(page, "Company WhatsApp number").fill("0803 555 0101");
    await button(page, "Save number").click();
    await expect(notice(page)).toContainText("WhatsApp number saved.");
  }, { critical: true });

  await s.step("Add a QA estate in Lekki", "The new estate's page", async () => {
    await page.goto("/estates/new");
    await field(page, "Estate name").fill(page5.estate!);
    await field(page, "State or region").selectOption("Lagos");
    await field(page, "City or town").fill("Lagos");
    await field(page, "Area").fill("Lekki");
    await button(page, "Add estate").click();
    await expect(heading1(page, page5.estate!)).toBeVisible();
    page5.estateId = page.url().split("/estates/")[1]?.split(/[/?#]/)[0];
  }, { critical: true });

  await s.step("Write the information: price, title, inspection, location, what's included", "Draft version 1 open with the Photos and Video links sections", async () => {
    await openTab(page, "Property information");
    await button(page, "Write the information").click();
    const editor = form(page, "Edit draft version 1");
    await button(editor, "Add price").click();
    const price = editor.getByRole("group", { name: "Price 1" });
    await field(price, "Size").fill("500 sqm");
    await field(price, "Price (NGN)").fill("15000000");
    await button(editor, "Add title document").click();
    await field(editor.getByRole("group", { name: "Title document 1" }), "Document").selectOption({ label: "Excision" });
    await field(editor.getByRole("group", { name: "Title document 1" }), "Status").selectOption({ label: "Obtained" });
    await editor.getByRole("group", { name: "Inspection days" }).getByLabel("Saturday").check();
    await field(editor, "Times").fill("10am to 2pm");
    await field(editor, "How to describe the location").fill("Five minutes past the Lekki toll gate; turn left at the filling station.");
    await button(editor.locator("#info-edit-included"), "Add item").click();
    await field(editor.getByRole("group", { name: "Included 1" }), "Included").fill("Survey plan and perimeter fence");
    await expect(field(editor, "Upload photos")).toBeAttached();
    await expect(button(editor, "Add video link")).toBeVisible();
  }, { critical: true });

  await s.step("Upload a file that only says it is a JPEG", "Refused: A photo must be a JPEG, PNG or WebP image.", async () => {
    await page.getByLabel("Upload photos").setInputFiles(fixture("not-a-photo.jpg"));
    await seeText(page, "not-a-photo.jpg: A photo must be a JPEG, PNG or WebP image.");
    await expect(page.getByRole("group", { name: /^Photo \d+$/ })).toHaveCount(0);
  });

  await s.step("Upload a site photo with GPS location, the layout plan and the estate map", "Three photos; the first is the Cover", async () => {
    expect(hasGps(fs.readFileSync(fixture("estate-site-gps.jpg"))), "the fixture carries GPS").toBe(true);
    await page.getByLabel("Upload photos").setInputFiles([fixture("estate-site-gps.jpg"), fixture("estate-layout-plan.png"), fixture("estate-map.webp")]);
    const photos = page.getByRole("group", { name: /^Photo \d+$/ });
    await expect(photos).toHaveCount(3, { timeout: 180_000 });
    await expect(page.getByText("Loading photo…")).toHaveCount(0, { timeout: 120_000 });
    await expect(photos.first().getByText("Cover")).toBeVisible();
  }, { critical: true });

  await s.step("Set what each photo shows and a caption with markup in it", "Saved as typed", async () => {
    const photos = page.getByRole("group", { name: /^Photo \d+$/ });
    await field(photos.nth(0), "Caption (optional)").fill(SCRIPT_CAPTION);
    await field(photos.nth(1), "Shows").selectOption({ label: "Layout plan" });
    await field(photos.nth(1), "Caption (optional)").fill("Layout plan, phase 1");
    await field(photos.nth(2), "Shows").selectOption({ label: "Estate map" });
  });

  await s.step("Move the layout plan up, then back", "The cover follows the first photo", async () => {
    const photos = page.getByRole("group", { name: /^Photo \d+$/ });
    await button(photos.nth(1), "Move up").click();
    await expect(field(photos.first(), "Shows")).toHaveValue("layout_plan");
    await expect(photos.first().getByText("Cover")).toBeVisible();
    await button(photos.nth(1), "Move up").click();
    await expect(field(photos.first(), "Shows")).toHaveValue("site");
  });

  await s.step("Add a video link from a site that isn't allowed (Vimeo)", "Refused: use an https:// link from YouTube, Instagram, TikTok, Facebook or Google Drive", async () => {
    const editor = form(page, "Edit draft version 1");
    await button(editor, "Add video link").click();
    await field(editor, "Video link").fill("https://vimeo.com/123456");
    await field(editor, "Video title").fill("Drone tour");
    await button(editor, "Save draft").click();
    await expect(alert(page)).toHaveText("Video 1: use an https:// link from YouTube, Instagram, TikTok, Facebook or Google Drive.");
    return `Message: ${await alert(page).innerText()}`;
  });

  await s.step("Ask the API to take a look-alike site anyway", "Refused (400)", async () => {
    const versions = await apiAs(owner).get(`/property-info?estateId=${page5.estateId}`);
    const draft = (await versions.json()).data.versions.find((version: { status: string }) => version.status === "draft");
    const res = await apiAs(owner).write("patch", `/property-info/${draft.id}`, { content: { ...draft.content, videos: [{ url: "https://youtube.com.evil.example/watch?v=1", title: "Tour" }] } });
    expect(res.status()).toBe(400);
    const description = (await res.json()).description as string;
    expect(description).toMatch(/video/i);
    return `400: ${description}`;
  });

  await s.step("Use a YouTube link instead and save", "Draft version 1 saved with three photos and one video", async () => {
    const editor = form(page, "Edit draft version 1");
    await field(editor, "Video link").fill("https://youtu.be/qa-estate-tour");
    await button(editor, "Save draft").click();
    await expect(region(page, "Draft version 1")).toBeVisible();
  });
  await s.shot(page, "estate-photos-draft");
  await s.step("Download the site photo as stored", "No EXIF, no GPS, no XMP in the phone, full or link-preview sizes", async () => {
    const versions = await apiAs(owner).get(`/property-info?estateId=${page5.estateId}`);
    const draftId = (await versions.json()).data.versions.find((version: { status: string }) => version.status === "draft").id;
    const draft = (await (await apiAs(owner).get(`/property-info/${draftId}`)).json()).data.version;
    expect(draft.content.videos).toEqual([expect.objectContaining({ url: "https://youtu.be/qa-estate-tour", title: "Drone tour", host: "youtube" })]);
    page5.photoIds = draft.content.photos.map((photo: { photoId: string }) => photo.photoId);
    expect(page5.photoIds).toHaveLength(3);
    const sizes = [];
    for (const size of ["phone", "full", "share"]) {
      const res = await apiAs(owner).get(`/estate-photos/${page5.photoIds[0]}/${size}`);
      expect(res.status(), size).toBe(200);
      const bytes = await res.body();
      expect(hasGps(bytes), `${size}: GPS`).toBe(false);
      expect(hasMetadata(bytes), `${size}: metadata`).toBe(false);
      sizes.push(`${size} ${res.headers()["content-type"]} ${Math.round(bytes.length / 1024)} KB`);
    }
    return `Original had GPS; stored: ${sizes.join(", ")}, none with location or camera details.`;
  });


  await s.step("Review and approve version 1", "Approved version 1 shows the photos and the video link", async () => {
    await approveDraft(page, 1);
    const approved = region(page, "Approved version 1");
    await expect(approved.getByRole("link", { name: /Drone tour/ })).toHaveAttribute("href", "https://youtu.be/qa-estate-tour");
    await expect(approved.getByText(SCRIPT_CAPTION)).toBeVisible();
  });

  await s.step("Start version 2 with new location wording; don't approve it", "Draft version 2 saved", async () => {
    await button(page, "Edit information").click();
    const editor = form(page, "Edit draft version 2");
    await field(editor, "How to describe the location").fill(DRAFT_ONLY);
    await button(editor, "Save draft").click();
    await expect(region(page, "Draft version 2")).toBeVisible();
  });
  await owner.context.close();
});

// ── 57. Publish; a buyer opens the page on a phone ──────────────────────────

test("57. Publish and the buyer's page", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "57", "Publish the estate page; a buyer opens it on a phone on slow 3G and sees only approved information", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the Estate page tab", "Not published, with a Publish page button", async () => {
    await signInAs(owner, OWNER);
    await openEstate(page, page5.estate!);
    await pageTab(page);
    await seeText(page, "Not published");
    await expect(button(page, "Publish page")).toBeVisible();
  }, { critical: true });

  await s.step("Publish it", "Published, with its address and Copy link", async () => {
    await button(page, "Publish page").click();
    await expect(button(page, "Unpublish page")).toBeVisible();
    page5.url = (await page.getByTestId("estate-page-url").filter({ visible: true }).first().textContent())!.trim();
    page5.slug = page5.url.split("/e/")[1];
    expect(page5.url).toMatch(/\/e\/qa-page-[a-z0-9-]+$/);
    return page5.url;
  }, { critical: true });
  await s.shot(page, "estate-page-published");

  const buyer = await newBuyerPhone(browser);
  const images: string[] = [];
  buyer.page.on("request", (request) => void (request.resourceType() === "image" && images.push(request.url())));

  await s.step("A buyer opens the address on a phone, slow 3G", "The estate's name, area, cover photo and price; the visit is counted", async () => {
    const seconds = await openAndCount(buyer.page, page5.url!);
    const cover = buyer.page.locator("main img").first();
    await expect(cover).toHaveJSProperty("complete", true, { timeout: 120_000 });
    expect(await cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await seeText(buyer.page, "Lekki");
    await seeText(buyer.page, /15,000,000/);
    return `Name shown after ${seconds.toFixed(1)} s on slow 3G.`;
  }, { critical: true });

  await s.step("Look at what the phone downloaded", "Phone-sized photos only; photos below the first load lazily", async () => {
    const lazy = await buyer.page.locator("main img").evaluateAll((all) => all.slice(1).map((image) => (image as HTMLImageElement).loading));
    expect(lazy.every((value) => value === "lazy")).toBe(true);
    const photos = images.filter((url) => url.includes("/photos/"));
    expect(photos.length).toBeGreaterThan(0);
    expect(photos.every((url) => url.endsWith("/phone"))).toBe(true);
    const timing = await buyer.page.evaluate(() => {
      const paint = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
      const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const bytes = (list: PerformanceResourceTiming[]) => Math.round(list.reduce((sum, entry) => sum + entry.transferSize, 0) / 1024);
      return {
        paint: (paint / 1000).toFixed(1),
        html: Math.round(navigation.transferSize / 1024),
        scripts: bytes(resources.filter((entry) => entry.initiatorType === "script")),
        styles: bytes(resources.filter((entry) => entry.initiatorType === "link" || entry.name.endsWith(".css"))),
        images: bytes(resources.filter((entry) => entry.initiatorType === "img")),
        fonts: bytes(resources.filter((entry) => /\.(woff2?|ttf)$/.test(entry.name))),
      };
    });
    return `${photos.length} photo request(s), all phone size; ${lazy.length} below the fold lazy. First paint ${timing.paint} s; downloaded: page ${timing.html} KB, scripts ${timing.scripts} KB, styles ${timing.styles} KB, fonts ${timing.fonts} KB, images ${timing.images} KB.`;
  });

  await s.step("Read the photos, video link and inspection times", "Caption shown as text (no script ran); video as a link to YouTube, no player", async () => {
    await seeText(buyer.page, SCRIPT_CAPTION);
    await expect(buyer.page.getByRole("link", { name: /Drone tour/ })).toHaveAttribute("href", "https://youtu.be/qa-estate-tour");
    await expect(buyer.page.locator("iframe, video")).toHaveCount(0);
    await seeText(buyer.page, "10am to 2pm");
    await seeText(buyer.page, "Survey plan and perimeter fence");
  });

  await s.step("Look for the draft's wording, buyers and team", "None of it: only approved version 1", async () => {
    const text = await buyer.page.locator("body").innerText();
    for (const hidden of [DRAFT_ONLY, "Halima Musa", "Funmi Coker", "Yusuf Abdullahi", "Adaeze", REP_NAME, "@example.com"]) expect(text, hidden).not.toContain(hidden);
    await seeText(buyer.page, "Five minutes past the Lekki toll gate");
  });

  await s.step("Read the page through the public API", "Only the page's documented fields; no ids of people, buyers or notes", async () => {
    const res = await buyer.context.request.get(`${WALKTHROUGH.apiUrl}/api/v1/public/estate-pages/${page5.slug}`);
    expect(res.status()).toBe(200);
    const view = (await res.json()).data.page;
    const allowed = ["approvedAt", "availableUnits", "company", "description", "directions", "extraFees", "faqs", "hasWhatsApp", "included", "infrastructure", "inspection", "locale", "location", "name", "noExtraFees", "offers", "paymentPlans", "photos", "prices", "searchEngines", "slug", "titleDocuments", "version", "videos"];
    expect(Object.keys(view).filter((key) => !allowed.includes(key))).toEqual([]);
    expect(Object.keys(view.company)).toEqual(["name"]);
    const text = JSON.stringify(view);
    for (const hidden of [DRAFT_ONLY, "Halima", "@example.com", page5.estateId!, "organizationId", "createdBy"]) expect(text, hidden).not.toContain(hidden);
    expect(view.version).toBe(1);
  });

  await s.step("Read the link preview and search settings", "og:title, og:image (a 1200×630 JPEG); robots noindex", async () => {
    await expect(buyer.page.locator('meta[property="og:title"]')).toHaveAttribute("content", new RegExp(`^${page5.estate}`));
    const image = await buyer.page.locator('meta[property="og:image"]').getAttribute("content");
    const preview = await buyer.context.request.get(image!);
    expect(preview.headers()["content-type"]).toBe("image/jpeg");
    await expect(buyer.page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    return `og:image ${preview.headers()["content-type"]}, ${Math.round((await preview.body()).length / 1024)} KB`;
  });
  await s.shot(buyer.page, "estate-page-buyer");

  await s.step("Tap Chat on WhatsApp", "WhatsApp opens to the company's number with the estate's name", async () => {
    const sentTo = await tapWhatsApp(buyer.page);
    expect(sentTo.pathname).toBe("/2348035550101");
    const message = sentTo.searchParams.get("text");
    expect(message).toBe(`Hi, I'm interested in ${page5.estate}`);
    return `Message: ${message}`;
  });
  await buyer.context.close();
  await owner.context.close();
});

// ── 58. Shared through a campaign's tracked link ────────────────────────────

test("58. Campaign link to the page", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "58", "A campaign's tracked link opens the estate page; the visit and the WhatsApp enquiry count for the campaign (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  page5.campaign = `QA Page campaign ${testInfo.project.name} ${ID}`;

  await s.step("Sign in and add an Instagram campaign that sends buyers to the estate's page", "Saved with an IG code", async () => {
    await signInAs(owner, OWNER);
    await page.goto("/campaigns/new");
    await field(page, "Campaign name").fill(page5.campaign!);
    await field(page, "Platform").selectOption({ label: "Instagram" });
    await field(page, "Send buyers to").selectOption({ label: "The estate's page" });
    await seeText(page, /Links open the estate's page/);
    await field(page, "Estate (optional)").selectOption({ label: page5.estate! });
    await button(page, "Add campaign").click();
    await expect(heading1(page, page5.campaign!)).toBeVisible();
    page5.code = (await page.getByText(/^IG-\d{2,}$/).filter({ visible: true }).first().innerText()).trim();
    return `Code ${page5.code}.`;
  }, { critical: true });

  await s.step("Add a link for the Instagram bio", "A short link", async () => {
    const links = region(page, "Links and QR codes");
    await field(links, "Where it appears").fill("Instagram bio");
    await button(links, "Add link").click();
    const row = links.getByRole("list", { name: "Links" }).getByRole("listitem").filter({ hasText: "Instagram bio" });
    page5.shortUrl = (await row.getByText(/\/[A-Za-z0-9]{7}$/).innerText()).trim();
    return page5.shortUrl;
  }, { critical: true });

  const buyer = await newBuyerPhone(browser);
  await s.step("A buyer opens the short link on a phone, slow 3G", "The estate page with the link's code in the address; the visit is counted", async () => {
    const seconds = await openAndCount(buyer.page, page5.shortUrl!);
    expect(buyer.page.url()).toMatch(new RegExp(`/e/${page5.slug}\\?l=[A-Za-z0-9]{7}$`));
    return `Landed on ${new URL(buyer.page.url()).pathname} after ${seconds.toFixed(1)} s.`;
  }, { critical: true });

  await s.step("The buyer taps Chat on WhatsApp", "The message carries the campaign's code", async () => {
    const message = (await tapWhatsApp(buyer.page)).searchParams.get("text");
    expect(message).toBe(`Hi, I'm interested in ${page5.estate} [ref ${page5.code}]`);
    return `Message: ${message}`;
  });
  await buyer.context.close();

  await s.step("Back in the app: the campaign and the estate page's visits", "The campaign has 1 click; the page's visits show the campaign with 1 visit and 1 enquiry", async () => {
    await page.reload();
    await expect(region(page, "Summary")).toContainText("1 click");
    await openEstate(page, page5.estate!);
    await pageTab(page);
    const row = page.getByRole("table", { name: /Visits in the last/ }).getByRole("row").filter({ hasText: page5.campaign! });
    await expect(row).toContainText("Campaign");
    await expect(row.getByRole("cell")).toHaveText(["1", "1"]);
  });
  await s.shot(page, "estate-page-visits");
  await owner.context.close();
});

// ── 59. A rep shares the page; can't upload or publish ──────────────────────

test("59. Rep shares the page", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "59", "A sales rep shares the estate page on WhatsApp; their share is counted; they can't upload photos or publish", PHASE);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;
  await rep.context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: WALKTHROUGH.appUrl });
  await rep.context.route("https://wa.me/**", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }));

  await s.step("Sign in as a rep, filter estates by Lekki and select the QA estate", "Share 1 estate", async () => {
    await signInAs(rep, REP);
    await navTo(page, "Estates");
    await field(page, "Area").selectOption("Lekki");
    await page.getByRole("checkbox", { name: `Select ${page5.estate} to share` }).check();
    await expect(button(page, "Share 1 estate")).toBeVisible();
  }, { critical: true });

  await s.step("Share it", "WhatsApp opens with the estate, its place and a link naming the rep's share", async () => {
    const [popup] = await Promise.all([page.waitForEvent("popup"), button(page, "Share 1 estate").click()]);
    await popup.waitForURL(/^https:\/\/wa\.me\//);
    const message = new URL(popup.url()).searchParams.get("text") ?? "";
    expect(message).toContain(page5.estate!);
    expect(message).toContain("Lekki, Lagos");
    page5.shareUrl = message.match(/https?:\/\/\S+\?s=[A-Za-z0-9]{10}/)?.[0];
    expect(page5.shareUrl).toBeTruthy();
    expect(page5.shareUrl!.startsWith(page5.url!)).toBe(true);
    await popup.close();
    return `Message: ${message.replace(/\n/g, " / ")}`;
  }, { critical: true });

  await s.step("Open the Estate page tab", "The address, Copy link and Share; no Publish, no visits table", async () => {
    await openEstate(page, page5.estate!);
    await pageTab(page);
    await expect(button(page, "Share estate page")).toBeVisible();
    await expect(page.getByRole("button", { name: /Publish page|Unpublish page/ })).toHaveCount(0);
    await expect(page.getByRole("table", { name: /Visits in the last/ })).toHaveCount(0);
  });
  await s.shot(page, "rep-estate-page");

  await s.step("Open Property information", "Approved version 1, with no editing and no photo upload", async () => {
    await openTab(page, "Property information");
    await expect(region(page, "Approved version 1")).toBeVisible();
    await expect(page.getByRole("button", { name: /Edit information|Continue editing|Write the information/ })).toHaveCount(0);
    await expect(page.getByLabel("Upload photos")).toHaveCount(0);
  });

  await s.step("Upload a photo, publish or unpublish, and read visits through the API", "Refused (403) each time", async () => {
    const upload = await rep.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/estate-photos?estateId=${page5.estateId}`, {
      headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "image/jpeg" },
      data: fs.readFileSync(fixture("estate-site-gps.jpg")),
    });
    expect(upload.status()).toBe(403);
    expect((await apiAs(rep).write("patch", `/estates/${page5.estateId}/page`, { published: false })).status()).toBe(403);
    expect((await apiAs(rep).get(`/estates/${page5.estateId}/page-stats`)).status()).toBe(403);
  });
  await rep.context.close();

  const buyer = await newBuyerPhone(browser);
  await s.step("A buyer opens the rep's link and taps WhatsApp", "The page opens; the visit is counted; the enquiry goes to the company", async () => {
    await openAndCount(buyer.page, page5.shareUrl!);
    const message = (await tapWhatsApp(buyer.page)).searchParams.get("text");
    expect(message).toBe(`Hi, I'm interested in ${page5.estate}`);
  });
  await buyer.context.close();
});

// ── 60. Visits by source; unpublish ─────────────────────────────────────────

test("60. Unpublish", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "60", "The page's visits by source, then unpublish: buyers see the not-available page (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the Estate page tab", "Visits: direct 1/1, the campaign 1/1, Tunde Bello's share 1/1", async () => {
    await signInAs(owner, OWNER);
    await openEstate(page, page5.estate!);
    await pageTab(page);
    const table = page.getByRole("table", { name: /Visits in the last/ });
    for (const [source, label] of [["Direct", "Direct"], ["Campaign", page5.campaign!], ["Shared by", REP_NAME]]) {
      const row = table.getByRole("row").filter({ hasText: label }).filter({ hasText: source });
      await expect(row.getByRole("cell"), label).toHaveText(["1", "1"]);
    }
    await expect(table.getByRole("row").last().getByRole("cell")).toHaveText(["3", "3"]);
  }, { critical: true });

  await s.step("Unpublish the page", "A warning first; then Not published", async () => {
    let warning = "";
    page.once("dialog", (dialog) => void (warning = dialog.message()));
    await button(page, "Unpublish page").click();
    await expect(button(page, "Publish page")).toBeVisible();
    await seeText(page, "Not published");
    return `Warning: ${warning}`;
  }, { critical: true });
  await s.shot(page, "estate-page-unpublished");

  const buyer = await newBuyerPhone(browser);
  await s.step("A buyer opens the page's address", "Estate page not available, with the Estapath logo and noindex; nothing of the estate", async () => {
    await buyer.page.goto(page5.url!);
    await expect(buyer.page.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible({ timeout: 120_000 });
    await expect(buyer.page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    await expect(buyer.page.getByText(page5.estate!)).toHaveCount(0);
  });
  await s.shot(buyer.page, "estate-page-not-available");

  await s.step("The buyer opens the rep's link and the campaign's short link", "Not available, and the short link answers 410", async () => {
    await buyer.page.goto(page5.shareUrl!);
    await expect(buyer.page.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible({ timeout: 120_000 });
    const res = await buyer.context.request.get(page5.shortUrl!, { maxRedirects: 0 });
    expect(res.status()).toBe(410);
    const api = await buyer.context.request.get(`${WALKTHROUGH.apiUrl}/api/v1/public/estate-pages/${page5.slug}`);
    expect(api.status()).toBe(404);
    const photo = await buyer.context.request.get(`${WALKTHROUGH.apiUrl}/api/v1/public/estate-pages/${page5.slug}/photos/${page5.photoIds[0]}/phone`);
    expect(photo.status()).toBe(404);
    return `Short link ${res.status()}; page API ${api.status()}; photo ${photo.status()}.`;
  });
  await buyer.context.close();
  await owner.context.close();
});

// ── 61. Another company ─────────────────────────────────────────────────────

test("61. Another company and the page", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "61", "Another company's owner can't see, publish or share this estate's page or photos", PHASE);
  const other = await newPerson(browser, testInfo);
  const { page } = other;

  await s.step("Sign in as Second Homes' owner", "Their dashboard", () => signInAs(other, OTHER), { critical: true });
  await s.step("Open the estate's page tab by its address", "Not found: no Publish, no address", async () => {
    await page.goto(`/estates/${page5.estateId}/page`);
    await expect(page.getByRole("button", { name: /Publish page|Unpublish page/ })).toHaveCount(0);
    await expect(page.getByTestId("estate-page-url")).toHaveCount(0);
  });
  await s.step("Publish it, read its visits, share it, read and add its photos through the API", "404 or refused every time", async () => {
    const results = {
      publish: (await apiAs(other).write("patch", `/estates/${page5.estateId}/page`, { published: true })).status(),
      stats: (await apiAs(other).get(`/estates/${page5.estateId}/page-stats`)).status(),
      share: (await apiAs(other).write("post", "/estates/shares", { estateIds: [page5.estateId] })).status(),
      photo: (await apiAs(other).get(`/estate-photos/${page5.photoIds[0]}/phone`)).status(),
      upload: (
        await other.context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/estate-photos?estateId=${page5.estateId}`, {
          headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "image/jpeg" },
          data: fs.readFileSync(fixture("estate-site-gps.jpg")),
        })
      ).status(),
    };
    expect(results.publish).toBe(404);
    expect(results.stats).toBe(404);
    expect([400, 404]).toContain(results.share);
    expect(results.photo).toBe(404);
    expect(results.upload).toBe(404);
    return JSON.stringify(results);
  });
  await s.step("Open the estate's public address", "Still not available (the page stayed unpublished)", async () => {
    await page.goto(page5.url!);
    await expect(page.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible();
  });
  await other.context.close();
});
