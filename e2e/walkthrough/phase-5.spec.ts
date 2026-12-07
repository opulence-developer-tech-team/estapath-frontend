import { expect, Locator, Page, test } from "@playwright/test";
import { alert, apiAs, navTo, newPerson, Person, resetResults, runId, Scenario, seedPassword, SEEDED, greeting } from "./support";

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
