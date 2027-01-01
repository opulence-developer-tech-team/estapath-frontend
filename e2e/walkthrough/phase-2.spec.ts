import { expect, Locator, Page, test } from "@playwright/test";
import {
  alert,
  apiAs,
  auditScreen,
  navTo,
  newPerson,
  Person,
  resetResults,
  runId,
  Scenario,
  seedPassword,
  SEEDED,
  setOnline,
  greeting,
  homeOf,
} from "./support";

// Phase 2 walkthrough: estates, plots and units, payment plans and property
// information, as the Owner/Admin, a sales rep and another company. Runs
// after phase-1.spec.ts on the same stack; numbering carries on from it.
// Data this run makes is in its own estate, archived at the end; the seeded
// estates (RUNBOOK §5) are only read.
test.describe.configure({ mode: "serial" });

const ID = runId();
const PHASE = 2;
const SEEDED_ESTATES = { palm: "Palm Grove Estate", cedar: "Cedar Court", riverside: "Riverside Gardens" };

// Shared by the scenarios of one project (phone or desktop).
const state: { estate?: string; estateId?: string; palmId?: string; riversideId?: string } = {};

// ── Screen helpers (what a user does) ───────────────────────────────────────

// Next keeps visited pages mounted but hidden: look among the visible ones.
const field = (scope: Page | Locator, label: string) => scope.getByLabel(label, { exact: true }).filter({ visible: true }).first();
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter({ visible: true }).first();
const form = (page: Page, name: string) => page.getByRole("form", { name });
const region = (page: Page, name: string) => page.getByRole("region", { name });
const seeText = (page: Page, text: string) => expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
const seeHeading = (page: Page, name: string | RegExp) => expect(page.getByRole("heading", { name }).filter({ visible: true }).first()).toBeVisible();

const signInAs = async (person: Person, email: string, firstName: string) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(seedPassword());
  await button(page, "Sign in").click();
  // A slow database can hold sign-in past 30 s; if it doesn't go through,
  // say what the form said (as phase 4 does since 11 December).
  await expect(page).toHaveURL(homeOf(email), { timeout: 60_000 }).catch(async (error: Error) => {
    const said = await alert(page).innerText({ timeout: 1_000 }).catch(() => "no message");
    throw new Error(`Still on sign-in (${said}): ${error.message.split("\n")[0]}`);
  });
  await seeHeading(page, greeting(firstName));
};

const estatesList = (page: Page) => page.getByRole("list", { name: "Estates" });
const estateCard = (page: Page, name: string) => estatesList(page).locator("li").filter({ hasText: name }).first();

const openEstates = async (page: Page) => {
  await navTo(page, "Estates");
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
  await expect(estatesList(page).locator("li").first()).toBeVisible();
};

const openEstate = async (page: Page, name: string) => {
  await openEstates(page);
  await estateCard(page, name).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

const openTab = async (page: Page, label: string) => {
  await page.getByRole("navigation", { name: "Estate sections" }).getByRole("link", { name: label, exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Estate sections" }).getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
};

const units = (page: Page) => page.getByRole("list", { name: "Units" });
const unitRow = (page: Page, label: string) => units(page).locator("li").filter({ has: page.getByText(label, { exact: true }) }).first();
// A unit's action button. On a phone the row is compact and is tapped first
// to open its actions (P2-FIX); on a desktop they are always shown.
const unitAction = async (page: Page, label: string, name: string) => {
  const row = unitRow(page, label);
  const closed = row.locator("button[aria-expanded=false]");
  if (await closed.count()) await closed.click();
  return button(row, name);
};
const plans = (page: Page) => page.getByRole("list", { name: "Payment plans" });
const planCard = (page: Page, name: string) => plans(page).locator("li").filter({ has: page.getByText(name, { exact: true }) }).first();

const addUnit = async (page: Page, label: string, size: string, price: string) => {
  await button(page, "Add unit").click();
  const add = form(page, "Add a plot or unit");
  await field(add, "Plot or unit number").fill(label);
  await field(add, "Size").fill(size);
  await field(add, "Price (NGN)").fill(price);
  await button(add, "Add unit").click();
  return add;
};

const addPercentPlan = async (page: Page, name: string, percent: string, count: string) => {
  await button(page, "Add plan").click();
  const add = form(page, "Add a payment plan");
  await field(add, "Plan name").fill(name);
  await field(add, "Deposit (%)").fill(percent);
  await field(add, "Number of monthly instalments").fill(count);
  await button(add, "Add plan").click();
  return add;
};

// The owner's API view, to find ids for the attack checks.
const estateIdByName = async (owner: Person, name: string) => {
  const res = await apiAs(owner).get("/estates");
  const estates = (await res.json()).data.estates as { id: string; name: string }[];
  return estates.find((estate) => estate.name === name)!.id;
};

const versionsOf = async (owner: Person, estateId: string) => {
  const res = await apiAs(owner).get(`/property-info?estateId=${estateId}`);
  return (await res.json()).data.versions as { id: string; version: number; status: string }[];
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 9. The seeded estates ───────────────────────────────────────────────────

test("9. Seeded estates", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "9", "The seeded estates (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in as the Demo Estates owner", "Dashboard greets Adaeze", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step("Open Estates from the menu", "The three seeded estates are listed", async () => {
    await openEstates(page);
    for (const name of Object.values(SEEDED_ESTATES)) await expect(estateCard(page, name)).toBeVisible();
    state.palmId = await estateIdByName(owner, SEEDED_ESTATES.palm);
    state.riversideId = await estateIdByName(owner, SEEDED_ESTATES.riverside);
  });
  await s.step("Read Palm Grove's card", "18 units (12, plus the 6 the Phase 4 seed added for its sales), 3 payment plans, information v1 approved", async () => {
    const card = estateCard(page, SEEDED_ESTATES.palm);
    await expect(card).toContainText("18 units");
    await expect(card).toContainText("3 payment plans");
    await expect(card).toContainText("Information v1 approved");
    return (await card.innerText()).replace(/\s+/g, " ");
  });
  await s.step("Read Riverside Gardens' card", "No approved information: Draft waiting", async () => {
    await expect(estateCard(page, SEEDED_ESTATES.riverside)).toContainText("Draft waiting");
  });
  await s.step("Open Palm Grove Estate", "Name, place line and the five sections (Estapath AI from 5a); Units open", async () => {
    await estateCard(page, SEEDED_ESTATES.palm).click();
    await expect(page.getByRole("heading", { level: 1, name: SEEDED_ESTATES.palm })).toBeVisible();
    await seeText(page, "Eleko, Ibeju-Lekki, Lagos");
    const tabs = page.getByRole("navigation", { name: "Estate sections" }).getByRole("link");
    await expect(tabs).toHaveText(["Units", "Payment plans", "Property information", "Estapath AI", "Estate page", "About"]);
    await expect(tabs.first()).toHaveAttribute("aria-current", "page");
  });
  await s.step("Read the units", "18 units, A-1 first, in plot order (A-1 to A-12, then B-1 to B-6), with size and price in naira", async () => {
    await expect(units(page).locator("li")).toHaveCount(18);
    const first = units(page).locator("li").first();
    await expect(first).toContainText("A-1");
    await expect(first).toContainText("Plot · 500 m²");
    await expect(first).toContainText("₦15,000,000");
    await expect(units(page).locator("li").nth(12)).toContainText("B-1");
  });
  await s.step("Open Payment plans", "Outright, 12 months and 24 months with their terms", async () => {
    await openTab(page, "Payment plans");
    await expect(plans(page).locator("li")).toHaveCount(3);
    await expect(planCard(page, "24 months")).toContainText("₦3,000,000");
    await expect(planCard(page, "24 months")).toContainText("24 monthly instalments of ₦550,000");
    await expect(planCard(page, "Outright")).toContainText("Nothing more: paid in full");
  });
  await s.step("Open Property information", "Approved version 1: prices, C of O obtained, inspection days", async () => {
    await openTab(page, "Property information");
    const approved = region(page, "Approved version 1");
    await expect(approved).toContainText("₦18,500,000");
    await expect(approved).toContainText("Certificate of Occupancy (C of O)");
    await expect(approved).toContainText("Saturday, Sunday · 10am to 3pm");
    await expect(approved).toContainText("Is the land dry?");
  });
  await s.step("Open About", "Address and the team's description", async () => {
    await openTab(page, "About");
    await seeText(page, "Off Lekki-Epe Expressway, by Eleko junction");
    await seeText(page, "Dry land, 5 minutes from the expressway.");
  });
  await s.shot(page, "palm-grove-about");
  await owner.context.close();
});

// ── 10. Add an estate ───────────────────────────────────────────────────────

test("10. Add an estate", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "10", "Add and edit an estate (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  state.estate = `QA Estate ${testInfo.project.name} ${ID}`;

  await s.step("Sign in as the Demo Estates owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await s.step("Open Add estate and save it empty", "Estate name is required.", async () => {
    await openEstates(page);
    await page.getByRole("link", { name: "Add estate" }).click();
    await seeHeading(page, "Add an estate");
    await button(page, "Add estate").click();
    await expect(alert(page)).toHaveText("Estate name is required.");
  });
  await s.step("Type a script as the map link", "The map link must start with https://.", async () => {
    await field(page, "Estate name").fill(state.estate!);
    await button(page, "Add an address, map or description (optional)").click();
    await field(page, "Map link (optional)").fill("javascript:alert(1)");
    await button(page, "Add estate").click();
    await expect(alert(page)).toHaveText("The map link must start with https://.");
  });
  await s.step("Use a seeded estate's name in lower case", "You already have an estate with this name.", async () => {
    await field(page, "Estate name").fill(SEEDED_ESTATES.palm.toLowerCase());
    await field(page, "Map link (optional)").fill("");
    await button(page, "Add estate").click();
    await expect(alert(page)).toHaveText("You already have an estate with this name.");
  });
  await s.step("Fill it in properly and add it", "The new estate's page, with its place line", async () => {
    await field(page, "Estate name").fill(state.estate!);
    await field(page, "State or region").selectOption("Lagos");
    await field(page, "City or town").fill("Epe");
    await field(page, "Area").fill("Itoikin");
    await field(page, "Map link (optional)").fill("https://maps.example.com/qa");
    await field(page, "Description (optional)").fill("Walkthrough estate. Archived at the end of the run.");
    await button(page, "Add estate").click();
    await expect(page.getByRole("heading", { level: 1, name: state.estate })).toBeVisible();
    await seeText(page, "Itoikin, Epe, Lagos");
    state.estateId = page.url().split("/estates/")[1]?.split(/[/?#]/)[0];
  });
  await s.step("Edit the estate's city", "Saved; the place line changes", async () => {
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await expect(field(page, "State or region")).toHaveValue("Lagos");
    await field(page, "City or town").fill("Epe town");
    await button(page, "Save changes").click();
    await seeText(page, "Itoikin, Epe town, Lagos");
  });
  await s.shot(page, "new-estate");
  await owner.context.close();
});

// ── 11. Plots and units ─────────────────────────────────────────────────────

test("11. Plots and units", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "11", "Plots and units (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the walkthrough estate", "Units, empty, with Add unit", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await openEstate(page, state.estate!);
    await seeText(page, "No plots or units yet. Add each plot or house with its size and price.");
  }, { critical: true });
  await s.step("Add A-10, 600 sqm, typed as 18,000,000", "Listed at ₦18,000,000, available", async () => {
    await expect(await addUnit(page, "A-10", "600", "18,000,000")).toHaveCount(0);
    await expect(unitRow(page, "A-10")).toContainText("₦18,000,000");
    await expect(unitRow(page, "A-10")).toContainText("Available");
  });
  await s.step("Add A-2", "A-2 is listed before A-10 (plot order, not text order)", async () => {
    await expect(await addUnit(page, "A-2", "500", "15000000")).toHaveCount(0);
    await expect(units(page).locator("li").first()).toContainText("A-2");
  });
  await s.step("Type the price in words", "A message asks for a number; the form keeps what was typed", async () => {
    const add = await addUnit(page, "A-3", "500", "fifteen million");
    await expect(alert(page)).toHaveText("Please enter the price as a number, for example 15000000.");
    await expect(field(add, "Plot or unit number")).toHaveValue("A-3");
  });
  await s.step("Use A-2 again, in lower case", "This estate already has a plot or unit with this number.", async () => {
    const add = form(page, "Add a plot or unit");
    await field(add, "Plot or unit number").fill("a-2");
    await field(add, "Price (NGN)").fill("15000000");
    await button(add, "Add unit").click();
    await expect(alert(page)).toHaveText("This estate already has a plot or unit with this number.");
  });
  await s.step("Add A-3 with a double click on Add unit", "Only one A-3 is added", async () => {
    const add = form(page, "Add a plot or unit");
    await field(add, "Plot or unit number").fill("A-3");
    await button(add, "Add unit").dblclick();
    await expect(add).toHaveCount(0);
    await expect(units(page).locator("li").filter({ has: page.getByText("A-3", { exact: true }) })).toHaveCount(1);
    await expect(units(page).locator("li")).toHaveCount(3);
  });
  await s.step("Search for plot a2", "Only A-2 is listed; clearing the search lists all 3", async () => {
    const search = page.getByLabel("Search by plot number").filter({ visible: true });
    await search.fill("a2");
    await expect(units(page).locator("li")).toHaveCount(1);
    await expect(unitRow(page, "A-2")).toBeVisible();
    await search.fill("");
    await expect(units(page).locator("li")).toHaveCount(3);
  });
  await s.step("Look at a row's actions", "Phone: a compact row that opens Edit, Reserve, Remove when tapped. Desktop: a table with them on each line", async () => {
    const row = unitRow(page, "A-2");
    const toggle = row.locator("button[aria-expanded]");
    if (await toggle.count()) {
      await expect(button(row, "Edit")).toHaveCount(0);
      await toggle.click();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
    for (const name of ["Edit", "Reserve", "Remove"]) await expect(button(row, name)).toBeVisible();
  });
  await s.step("Edit A-2's price to 16,500,000.50", "Shown as ₦16,500,000.50", async () => {
    await (await unitAction(page, "A-2", "Edit")).click();
    const edit = form(page, "Edit A-2");
    await expect(field(edit, "Price (NGN)")).toHaveValue("15000000");
    await field(edit, "Price (NGN)").fill("16,500,000.50");
    await button(edit, "Save changes").click();
    await expect(unitRow(page, "A-2")).toContainText("₦16,500,000.50");
  });
  await s.step("Reserve A-2 and filter by Reserved", "A-2 marked Reserved; the filter shows only it", async () => {
    await (await unitAction(page, "A-2", "Reserve")).click();
    await expect(unitRow(page, "A-2")).toContainText("Reserved");
    const filters = page.getByRole("group", { name: "Show units" });
    await filters.getByRole("button", { name: /^Reserved \d/ }).click();
    await expect(units(page).locator("li")).toHaveCount(1);
    await filters.getByRole("button", { name: /^All \d/ }).click();
    await expect(units(page).locator("li")).toHaveCount(3);
  });
  await s.step("Remove A-10 (confirm)", "A-10 is no longer listed", async () => {
    await (await unitAction(page, "A-10", "Remove")).click();
    await expect(units(page).locator("li")).toHaveCount(2);
  });
  await s.shot(page, "units");
  await s.step("Back to Estates", "The card counts 2 units, 1 available", async () => {
    await page.getByRole("link", { name: "Back to estates" }).click();
    await expect(estateCard(page, state.estate!)).toContainText("2 units · 1 available");
  });
  await owner.context.close();
});

// ── 12. Payment plans ───────────────────────────────────────────────────────

test("12. Payment plans", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "12", "Payment plans (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the estate's Payment plans", "Empty, with Add plan", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await openEstate(page, state.estate!);
    await openTab(page, "Payment plans");
    await seeText(page, "No payment plans yet.");
  }, { critical: true });
  await s.step("Add 12 months: 30% deposit, 12 equal instalments", "Listed with its terms", async () => {
    await expect(await addPercentPlan(page, "12 months", "30", "12")).toHaveCount(0);
    await expect(planCard(page, "12 months")).toContainText("30% of the price");
    await expect(planCard(page, "12 months")).toContainText("12 monthly instalments, the balance split equally");
  });
  await s.step("Type a 120% deposit", "A message asks for 0 to 100", async () => {
    await addPercentPlan(page, "Too much", "120", "12");
    await expect(alert(page)).toHaveText("Please enter the deposit as a percentage from 0 to 100, for example 30.");
  });
  await s.step("Make it a fixed ₦2,000,000 deposit and 24 × ₦500,000", "Listed with both amounts", async () => {
    const add = form(page, "Add a payment plan");
    await field(add, "Plan name").fill("Fixed 24");
    await button(add, "More choices").click();
    await field(add, "Deposit type").selectOption({ label: "Fixed amount" });
    await field(add, "Deposit (NGN)").fill("2,000,000");
    await field(add, "Number of monthly instalments").fill("24");
    await field(add, "Monthly amount").selectOption({ label: "A fixed amount each month" });
    await field(add, "Each instalment (NGN)").fill("500000");
    await button(add, "Add plan").click();
    await expect(add).toHaveCount(0);
    await expect(planCard(page, "Fixed 24")).toContainText("₦2,000,000");
    await expect(planCard(page, "Fixed 24")).toContainText("24 monthly instalments of ₦500,000");
  });
  await s.step("Try 50% with no instalments", "Refused: with no instalments the deposit is 100%", async () => {
    await addPercentPlan(page, "Half now", "50", "0");
    await expect(alert(page)).toHaveText("With no instalments, the buyer pays 100% at once: choose a percentage deposit of 100.");
    await button(form(page, "Add a payment plan"), "Cancel").click();
  });
  await s.step("Edit 12 months into Outright (100%, no instalments)", "Shows Nothing more: paid in full", async () => {
    await button(planCard(page, "12 months"), "Edit").click();
    const edit = form(page, "Edit 12 months");
    await expect(field(edit, "Deposit (%)")).toHaveValue("30");
    await field(edit, "Plan name").fill("Outright");
    await field(edit, "Deposit (%)").fill("100");
    await field(edit, "Number of monthly instalments").fill("0");
    await button(edit, "Save changes").click();
    await expect(planCard(page, "Outright")).toContainText("Nothing more: paid in full");
  });
  await s.step("Stop offering Fixed 24", "Marked Not offered and listed last", async () => {
    await button(planCard(page, "Fixed 24"), "Stop offering").click();
    await expect(planCard(page, "Fixed 24")).toContainText("Not offered");
    await expect(plans(page).locator("li").last()).toContainText("Fixed 24");
  });
  await s.shot(page, "payment-plans");
  await owner.context.close();
});

// ── 13. Property information ────────────────────────────────────────────────

test("13. Property information", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "13", "Property information: draft, approve, change, discard (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the estate's Property information", "No approved information yet", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await openEstate(page, state.estate!);
    await openTab(page, "Property information");
    await seeText(page, "No approved information yet.");
  }, { critical: true });
  await s.step("Write the first version", "The editor for draft version 1 opens", async () => {
    await button(page, "Write the information").click();
    await expect(form(page, "Edit draft version 1")).toBeVisible();
  });
  await s.step("Fill in a price, a plan, a title document, inspection and a question; save", "Draft version 1, not used by the AI until approved", async () => {
    const editor = form(page, "Edit draft version 1");
    await button(editor, "Add price").click();
    const price = editor.getByRole("group", { name: "Price 1" });
    await field(price, "Size").fill("500 sqm");
    await field(price, "Price (NGN)").fill("15000000");
    await button(editor, "Add payment plan").click();
    const plan = editor.getByRole("group", { name: "Payment plan 1" });
    await field(plan, "Plan").selectOption({ label: "Outright" });
    await expect(field(plan, "How to describe it")).toHaveValue(/100% of the price deposit/);
    await button(editor, "Add title document").click();
    await field(editor.getByRole("group", { name: "Title document 1" }), "Document").selectOption({ label: "Excision" });
    await field(editor.getByRole("group", { name: "Title document 1" }), "Status").selectOption({ label: "In progress" });
    await editor.getByRole("group", { name: "Inspection days" }).getByLabel("Saturday").check();
    await field(editor, "Times").fill("10am to 1pm");
    await button(editor, "Add question").click();
    const faq = editor.getByRole("group", { name: "Question 1" });
    await field(faq, "Question").fill("Is there a C of O?");
    await field(faq, "Answer").fill("Not yet: excision is in progress.");
    await button(editor, "Save draft").click();
    await expect(region(page, "Draft version 1")).toContainText("Not used by the AI until approved.");
  });
  await s.step("Review and approve", "First version note; approved version 1 shows what was typed", async () => {
    await button(region(page, "Draft version 1"), "Review and approve").click();
    const review = region(page, "Review draft version 1");
    await expect(review.getByRole("status")).toHaveText("This is the first version: everything below will be used.");
    await button(review, "Approve this version").click();
    const approved = region(page, "Approved version 1");
    await expect(approved).toContainText("₦15,000,000");
    await expect(approved).toContainText("Excision");
    await expect(approved).toContainText("Saturday · 10am to 1pm");
  });
  await s.step("Edit: change the price to 16,000,000 and save", "Draft version 2, started from version 1", async () => {
    await button(page, "Edit information").click();
    const editor = form(page, "Edit draft version 2");
    const price = editor.getByRole("group", { name: "Price 1" });
    await expect(field(price, "Price (NGN)")).toHaveValue("15000000");
    await field(price, "Price (NGN)").fill("16000000");
    await button(editor, "Save draft").click();
    await expect(region(page, "Draft version 2")).toContainText("Started from approved version 1.");
  });
  await s.step("Review the change", "Changed since version 1: Prices, marked on the section", async () => {
    await button(region(page, "Draft version 2"), "Review and approve").click();
    const review = region(page, "Review draft version 2");
    await expect(review.getByRole("status")).toHaveText("Changed since version 1: Prices");
    await expect(review.getByRole("region", { name: "Prices" })).toContainText("Changed");
    await expect(review.getByRole("region", { name: "Inspection" })).not.toContainText("Changed");
  });
  await s.shot(page, "review-v2");
  await s.step("Approve version 2", "Approved version 2 shows ₦16,000,000", async () => {
    await button(region(page, "Review draft version 2"), "Approve this version").click();
    await expect(region(page, "Approved version 2")).toContainText("₦16,000,000");
  });
  await s.step("Try to change approved version 1 through the API", "409: an approved version can never change", async () => {
    const v1 = (await versionsOf(owner, state.estateId!)).find((version) => version.version === 1)!;
    const res = await apiAs(owner).write("patch", `/property-info/${v1.id}`, { content: { faqs: [] } });
    expect(res.status()).toBe(409);
    return `HTTP ${res.status()}: ${(await res.json()).description}`;
  });
  await s.step("Start version 3, lose the connection, save", "An error is shown and the edit stays in the form", async () => {
    await button(page, "Edit information").click();
    const editor = form(page, "Edit draft version 3");
    await field(editor, "How to describe the location").fill("Ten minutes from Epe town.");
    await setOnline(owner, false);
    await button(editor, "Save draft").click();
    await expect(alert(page)).toBeVisible();
    await setOnline(owner, true);
    await expect(field(editor, "How to describe the location")).toHaveValue("Ten minutes from Epe town.");
    return `Message: ${await alert(page).innerText()}`;
  });
  await s.step("Back online, save again", "Draft version 3 saved", async () => {
    await button(form(page, "Edit draft version 3"), "Save draft").click();
    await expect(region(page, "Draft version 3")).toBeVisible();
  });
  await s.step("Discard draft version 3 (confirm)", "History: v3 discarded, v2 and v1 approved", async () => {
    await button(region(page, "Draft version 3"), "Discard draft").click();
    await expect(region(page, "Draft version 3")).toHaveCount(0);
    const history = page.getByRole("list", { name: "Versions" }).locator("li");
    await expect(history).toHaveCount(3);
    await expect(history.nth(0)).toContainText("Discarded");
    await expect(history.nth(1)).toContainText("Approved");
    await expect(history.nth(2)).toContainText("Approved");
  });
  await s.step("Back to Estates", "The card shows Information v2 approved", async () => {
    await page.getByRole("link", { name: "Back to estates" }).click();
    await expect(estateCard(page, state.estate!)).toContainText("Information v2 approved");
  });
  await owner.context.close();
});

// ── 14. Sales rep ───────────────────────────────────────────────────────────

test("14. Sales rep", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "14", "Sales rep: read only, approved information only", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = rep;

  await s.step("Sign in as rep1", "Dashboard greets Tunde", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(rep, SEEDED.rep, "Tunde");
  }, { critical: true });
  await s.step("Open Estates", "The estates are listed; no Add estate", async () => {
    await openEstates(page);
    await expect(page.getByRole("link", { name: "Add estate" })).toHaveCount(0);
  });
  await s.step("Open Palm Grove's units", "Prices shown; no Add unit, Edit, Reserve or Remove", async () => {
    await estateCard(page, SEEDED_ESTATES.palm).click();
    await expect(units(page).locator("li").first()).toContainText("₦15,000,000");
    for (const name of ["Add unit", "Edit", "Reserve", "Remove"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  });
  await s.step("Open Payment plans", "Plans shown; no Add plan or Stop offering", async () => {
    await openTab(page, "Payment plans");
    await expect(plans(page).locator("li")).toHaveCount(3);
    for (const name of ["Add plan", "Stop offering"]) await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  });
  await s.step("Open Property information", "Approved version 1 only; no Edit information or version history", async () => {
    await openTab(page, "Property information");
    await expect(region(page, "Approved version 1")).toContainText("Certificate of Occupancy (C of O)");
    await expect(page.getByRole("button", { name: "Edit information" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Versions" })).toHaveCount(0);
  });
  await s.step("Open Riverside Gardens' property information", "No approved information; the draft's text is not shown", async () => {
    await openEstate(page, SEEDED_ESTATES.riverside);
    await openTab(page, "Property information");
    await seeText(page, "No approved information yet. Ask an Owner or Admin to add and approve it.");
    await expect(page.getByText("Launch price, to be confirmed")).toHaveCount(0);
  });
  await s.step("Open Add estate by its address", "You do not have access to this.", async () => {
    await page.goto("/estates/new");
    await expect(alert(page)).toHaveText("You do not have access to this.");
  });
  await s.step("Attack: owner-only calls and the draft, with the rep's cookies", "403 for changes; 404 for the draft", async () => {
    const draftId = (await versionsOf(owner, state.riversideId!)).find((version) => version.status === "draft")!.id;
    const api = apiAs(rep);
    const results = {
      addUnit: (await api.write("post", "/units", { estateId: state.palmId, label: "R-99", type: "plot", size: { value: 1, unit: "sqm" }, priceMinor: 100 })).status(),
      startDraft: (await api.write("post", "/property-info", { estateId: state.palmId })).status(),
      approveDraft: (await api.write("patch", `/property-info/${draftId}/approve`)).status(),
      readDraft: (await api.get(`/property-info/${draftId}`)).status(),
    };
    expect(results).toEqual({ addUnit: 403, startDraft: 403, approveDraft: 403, readDraft: 404 });
    return JSON.stringify(results);
  });
  await s.shot(page, "rep-riverside");
  await rep.context.close();
  await owner.context.close();
});

// ── 15. Isolation ───────────────────────────────────────────────────────────

test("15. Isolation", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "15", "Estates are isolated between companies (attack test)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const { page } = other;

  await s.step("Sign in as Second Homes' owner", "Dashboard greets Ibrahim", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await signInAs(other, SEEDED.owner2, "Ibrahim");
  }, { critical: true });
  await s.step("Open Estates", "None of Demo Estates' estates are listed", async () => {
    await navTo(page, "Estates");
    await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
    await seeText(page, "No estates yet.");
    await expect(page.getByText(SEEDED_ESTATES.palm)).toHaveCount(0);
  });
  await s.step("Open Palm Grove by its address", "Estate not found.", async () => {
    await page.goto(`/estates/${state.palmId}`);
    await expect(alert(page)).toHaveText("Estate not found.");
  });
  await s.step("Attack: read and change Demo Estates' data with Second Homes' cookies", "404 for every call", async () => {
    const versions = await versionsOf(owner, state.palmId!);
    const unitsRes = await apiAs(owner).get(`/units?estateId=${state.palmId}`);
    const unitId = (await unitsRes.json()).data.units[0].id as string;
    const api = apiAs(other);
    const results = {
      estate: (await api.get(`/estates/${state.palmId}`)).status(),
      units: (await api.get(`/units?estateId=${state.palmId}`)).status(),
      plans: (await api.get(`/payment-plans?estateId=${state.palmId}`)).status(),
      info: (await api.get(`/property-info/${versions[0].id}`)).status(),
      reserve: (await api.write("patch", `/units/${unitId}/status`, { status: "reserved" })).status(),
      startDraft: (await api.write("post", "/property-info", { estateId: state.palmId })).status(),
      archive: (await api.write("patch", `/estates/${state.palmId}/archive`)).status(),
    };
    expect(Object.values(results).every((status) => status === 404), JSON.stringify(results)).toBe(true);
    return JSON.stringify(results);
  });
  await s.step("Demo Estates' data is unchanged", "Palm Grove active, A-1 available, version 1 still the latest approved", async () => {
    const estate = (await (await apiAs(owner).get(`/estates/${state.palmId}`)).json()).data.estate;
    expect(estate.status).toBe("active");
    expect(estate.summary.propertyInfo).toEqual({ approvedVersion: 1, hasDraft: false });
    const first = (await (await apiAs(owner).get(`/units?estateId=${state.palmId}`)).json()).data.units[0];
    expect(first).toMatchObject({ label: "A-1", status: "available" });
  });
  await s.shot(page, "other-company");
  await other.context.close();
  await owner.context.close();
});

// ── 16. Accessibility ───────────────────────────────────────────────────────

test("16. Accessibility", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "16", "Accessibility of the Phase 2 screens", PHASE);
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

  await s.step("Sign in as the Demo Estates owner", "Dashboard", () => signInAs(owner, SEEDED.owner, "Adaeze"), { critical: true });
  await check("Estates", () => openEstates(page));
  await check("Add estate", async () => {
    await page.getByRole("link", { name: "Add estate" }).click();
    await seeHeading(page, "Add an estate");
  });
  await check("Units with the add form open", async () => {
    await openEstate(page, state.estate!);
    await button(page, "Add unit").click();
    await expect(form(page, "Add a plot or unit")).toBeVisible();
  });
  await s.step("Add a unit with the keyboard only", "Type in each field, Enter adds it", async () => {
    const add = form(page, "Add a plot or unit");
    await field(add, "Plot or unit number").focus();
    await page.keyboard.type("K-1");
    await field(add, "Size").focus();
    await page.keyboard.type("450");
    await field(add, "Price (NGN)").focus();
    await page.keyboard.type("12000000");
    await page.keyboard.press("Enter");
    await expect(add).toHaveCount(0);
    await expect(unitRow(page, "K-1")).toContainText("₦12,000,000");
  });
  await check("Payment plans with the add form open", async () => {
    await openTab(page, "Payment plans");
    await button(page, "Add plan").click();
    await expect(form(page, "Add a payment plan")).toBeVisible();
  });
  await check("Property information editor", async () => {
    await openTab(page, "Property information");
    await button(page, "Edit information").click();
    await expect(form(page, "Edit draft version 4")).toBeVisible();
  });
  await check("Approve view", async () => {
    await button(form(page, "Edit draft version 4"), "Save draft").click();
    await button(region(page, "Draft version 4"), "Review and approve").click();
    await expect(region(page, "Review draft version 4")).toBeVisible();
  });
  await s.step("Leave nothing open", "Draft version 4 discarded", async () => {
    await button(region(page, "Review draft version 4"), "Back").click();
    await button(region(page, "Draft version 4"), "Discard draft").click();
    await expect(region(page, "Draft version 4")).toHaveCount(0);
  });
  await owner.context.close();
});

// ── 17. Archive ─────────────────────────────────────────────────────────────

test("17. Archive", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "17", "Archive and restore an estate (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;

  await s.step("Sign in and open the walkthrough estate", "Its page", async () => {
    await signInAs(owner, SEEDED.owner, "Adaeze");
    await openEstate(page, state.estate!);
  }, { critical: true });
  await s.step("Archive it (confirm)", "Archived note; no Add unit, Add plan or Edit information", async () => {
    await button(page, "Archive").click();
    await expect(page.getByRole("note")).toContainText("This estate is archived");
    await expect(page.getByRole("button", { name: "Add unit" })).toHaveCount(0);
    await openTab(page, "Payment plans");
    await expect(page.getByRole("button", { name: "Add plan" })).toHaveCount(0);
    await openTab(page, "Property information");
    await expect(page.getByRole("button", { name: "Edit information" })).toHaveCount(0);
    await expect(region(page, "Approved version 2")).toBeVisible();
  });
  await s.step("Restore it", "Active again: Add unit is back", async () => {
    await button(page, "Restore").click();
    await expect(page.getByRole("note")).toHaveCount(0);
    await openTab(page, "Units");
    await expect(button(page, "Add unit")).toBeVisible();
  });
  await s.step("Archive it again to leave the list tidy", "Hidden from Estates; shown under Show archived estates", async () => {
    await button(page, "Archive").click();
    await expect(page.getByRole("note")).toContainText("This estate is archived");
    await page.getByRole("link", { name: "Back to estates" }).click();
    await expect(estateCard(page, state.estate!)).toHaveCount(0);
    await page.getByRole("button", { name: /^Show archived estates/ }).click();
    await expect(estateCard(page, state.estate!)).toContainText("Archived");
  });
  await s.shot(page, "archived");
  await owner.context.close();
});

// ── 18. Service briefly unavailable ─────────────────────────────────────────
// P2-FIX: what a person sees when the API can't reach its database. The
// API's 503 is played by the browser here (the test database stays up).

const UNAVAILABLE_MESSAGE = "Service temporarily unavailable, please try again.";
const UNAVAILABLE_RESPONSE = {
  status: 503,
  contentType: "application/json",
  headers: { "Retry-After": "5" },
  body: JSON.stringify({ message: "unavailable", description: UNAVAILABLE_MESSAGE, data: null }),
};
const ESTATES_API = (url: URL) => url.pathname === "/api/v1/estates";
const LOGIN_API = (url: URL) => url.pathname === "/api/v1/auth/login";

test("18. Service unavailable", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "18", "Service briefly unavailable (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  let calls = 0;

  await s.step("Sign in while the service is down", "The message with Try again; sign-in is not sent again on its own", async () => {
    await page.route(LOGIN_API, (route) => {
      calls += 1;
      return route.fulfill(UNAVAILABLE_RESPONSE);
    });
    await page.goto("/sign-in");
    await field(page, "Email").fill(SEEDED.owner);
    await button(page, "Continue").click();
    await field(page, "Password").fill(seedPassword());
    await button(page, "Sign in").click();
    await expect(alert(page)).toContainText(UNAVAILABLE_MESSAGE);
    await expect(button(page, "Try again")).toBeVisible();
    expect(calls).toBe(1);
  }, { critical: true });
  await s.shot(page, "unavailable-sign-in");
  await s.step("The service is back: Try again", "Signed in", async () => {
    await page.unroute(LOGIN_API);
    await button(page, "Try again").click();
    await expect(page.getByRole("heading", { level: 1, name: greeting("Adaeze") })).toBeVisible();
  }, { critical: true });
  await s.step("Open Estates while the service is down", "Loaded again once on its own, then the message with Try again", async () => {
    calls = 0;
    await page.route(ESTATES_API, (route) => {
      calls += 1;
      return route.fulfill(UNAVAILABLE_RESPONSE);
    });
    await navTo(page, "Estates");
    await expect(alert(page)).toContainText(UNAVAILABLE_MESSAGE);
    expect(calls).toBe(2);
  });
  await s.shot(page, "unavailable-estates");
  await s.step("The service is back: Try again", "The estates are listed; the message is gone", async () => {
    await page.unroute(ESTATES_API);
    await button(page, "Try again").click();
    await expect(estateCard(page, SEEDED_ESTATES.palm)).toBeVisible();
    await expect(page.locator("p[role=alert]").filter({ visible: true })).toHaveCount(0);
  });
  await owner.context.close();
});
