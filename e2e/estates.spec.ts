import { expect, Page, test } from "@playwright/test";
import { dropReadsAtEnd, SEEDED, signIn, greeting, openMenu } from "./helpers";

dropReadsAtEnd(test);

// Visited pages stay mounted but hidden, so fields and messages are looked
// up among the visible ones only.
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const alert = (page: Page) => page.locator("p[role=alert]").filter({ visible: true });
const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// P2-S1: estates on a phone.

test("an owner adds an estate, edits it, archives and restores it", async ({ page }) => {
  const name = `Palm Grove ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await openMenu(page, "Estates");
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();

  await page.getByRole("link", { name: "Add estate" }).click();
  await field(page, "Estate name").fill(name);
  await field(page, "State or region").selectOption("Lagos");
  await field(page, "City or town").fill("Ibeju-Lekki");
  await page.getByRole("button", { name: "Add an address, map or description (optional)" }).click();
  await field(page, "Area").fill("Eleko");
  await field(page, "Map link (optional)").fill("https://maps.example.com/palm");
  await field(page, "Description (optional)").fill("Dry land near the expressway.");
  await page.getByRole("button", { name: "Add estate" }).click();

  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Eleko, Ibeju-Lekki, Lagos").filter({ visible: true })).toBeVisible();
  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByText("Dry land near the expressway.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open map" })).toHaveAttribute("href", "https://maps.example.com/palm");

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(field(page, "State or region")).toHaveValue("Lagos");
  await field(page, "Estate name").fill(`${name} Phase 2`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: `${name} Phase 2` })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("note")).toContainText("This estate is archived");
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("note")).toHaveCount(0);

  await page.getByRole("link", { name: "Back to estates" }).click();
  await expect(page.getByRole("list", { name: "Estates" }).getByText(`${name} Phase 2`)).toBeVisible();
});

test("a duplicate name and a script map link are refused with a message", async ({ page }) => {
  const name = `Cedar ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await page.goto("/estates/new");
  await field(page, "Estate name").fill(name);
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.goto("/estates/new");
  await field(page, "Estate name").fill(name.toLowerCase());
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(alert(page)).toHaveText("You already have an estate with this name.");

  await field(page, "Estate name").fill(`${name} 2`);
  await page.getByRole("button", { name: "Add an address, map or description (optional)" }).click();
  await field(page, "Map link (optional)").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(alert(page)).toHaveText("The map link must start with https://.");
});

test("a sales rep sees the estates but can't add or change them", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await openMenu(page, "Estates");
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Add estate" })).toHaveCount(0);

  await page.goto("/estates/new");
  await expect(alert(page)).toHaveText("You do not have access to this.");
});

// P2-S2: plots and units on a phone.

test("an owner adds units, filters them, edits, reserves and removes one", async ({ page }) => {
  const name = `Units ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await page.goto("/estates/new");
  await field(page, "Estate name").fill(name);
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByRole("link", { name: "Units", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("No plots or units yet.", { exact: false })).toBeVisible();

  const addUnit = async (label: string, size: string, price: string) => {
    await page.getByRole("button", { name: "Add unit" }).click();
    const form = page.getByRole("form", { name: "Add a plot or unit" });
    await form.getByLabel("Plot or unit number").fill(label);
    await form.getByLabel("Size", { exact: true }).fill(size);
    await form.getByLabel("Price (NGN)").fill(price);
    await form.getByRole("button", { name: "Add unit" }).click();
    await expect(form).toHaveCount(0);
  };
  await addUnit("A-10", "600", "18,000,000");
  await addUnit("A-2", "500", "15000000");

  const units = page.getByRole("list", { name: "Units" });
  await expect(units.locator("li").first()).toContainText("A-2");
  await expect(units.locator("li").first()).toContainText("₦15,000,000");
  await expect(units.locator("li").first()).toContainText("Plot · 500 m²");

  // A price that isn't a number, and a duplicate number in another case.
  await page.getByRole("button", { name: "Add unit" }).click();
  const form = page.getByRole("form", { name: "Add a plot or unit" });
  await form.getByLabel("Plot or unit number").fill("a-2");
  await form.getByLabel("Size", { exact: true }).fill("500");
  await form.getByLabel("Price (NGN)").fill("fifteen million");
  await form.getByRole("button", { name: "Add unit" }).click();
  await expect(alert(page)).toHaveText("Please enter the price as a number, for example 15000000.");
  await form.getByLabel("Price (NGN)").fill("15000000");
  await form.getByRole("button", { name: "Add unit" }).click();
  await expect(alert(page)).toHaveText("This estate already has a plot or unit with this number.");
  await form.getByRole("button", { name: "Cancel" }).click();

  // On a phone the rows are compact: tapping one opens its actions.
  const a2 = units.locator("li").filter({ hasText: "A-2" });
  await expect(page.getByRole("group", { name: "Actions for A-2" })).toHaveCount(0);
  await a2.locator("button[aria-expanded]").click();
  await expect(a2.locator("button[aria-expanded]")).toHaveAttribute("aria-expanded", "true");

  // Edit the price, reserve, filter.
  await a2.getByRole("button", { name: "Edit", exact: true }).click();
  const edit = page.getByRole("form", { name: "Edit A-2" });
  await expect(edit.getByLabel("Price (NGN)")).toHaveValue("15000000");
  await edit.getByLabel("Price (NGN)").fill("16500000.50");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(a2).toContainText("₦16,500,000.50");

  await a2.getByRole("button", { name: "Reserve", exact: true }).click();
  await expect(a2).toContainText("Reserved");
  const filters = page.getByRole("group", { name: "Show units" });
  await filters.getByRole("button", { name: /^Reserved \d/ }).click();
  await expect(units.locator("li")).toHaveCount(1);
  await filters.getByRole("button", { name: /^All \d/ }).click();
  await expect(units.locator("li")).toHaveCount(2);

  const a10 = units.locator("li").filter({ hasText: "A-10" });
  await a10.locator("button[aria-expanded]").click();
  // One row open at a time.
  await expect(page.getByRole("group", { name: "Actions for A-2" })).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await a10.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(units.locator("li")).toHaveCount(1);

  // The estates list counts them.
  await page.getByRole("link", { name: "Back to estates" }).click();
  await expect(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name })).toContainText("1 unit · 0 available");
});

// The seeded estates (RUNBOOK §5).
const openSeededEstate = async (page: Page, name: string) => {
  await openMenu(page, "Estates");
  await page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

test("a sales rep sees units and prices but no unit actions", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await openSeededEstate(page, "Palm Grove Estate");
  await expect(page.getByRole("heading", { name: "Plots and units" })).toBeVisible();
  const a1 = page.getByRole("list", { name: "Units" }).locator("li").filter({ hasText: "A-1" }).first();
  await expect(a1).toContainText("₦15,000,000");
  await expect(a1).toContainText("Plot · 500 m²");
  await expect(page.getByRole("button", { name: "Add unit" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reserve", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
});

// P2-S3: payment plans on a phone.

test("an owner adds payment plans, edits one, stops offering it and removes one", async ({ page }) => {
  const name = `Plans ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await page.goto("/estates/new");
  await field(page, "Estate name").fill(name);
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("link", { name: "Payment plans", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Payment plans", level: 2 })).toBeVisible();

  // 30% deposit, 12 equal instalments.
  await page.getByRole("button", { name: "Add plan" }).click();
  let form = page.getByRole("form", { name: "Add a payment plan" });
  await form.getByLabel("Plan name").fill("12 months");
  await form.getByLabel("Deposit (%)").fill("30");
  await form.getByLabel("Number of monthly instalments").fill("12");
  await form.getByRole("button", { name: "Add plan" }).click();
  await expect(form).toHaveCount(0);

  // Fixed deposit and fixed monthly amount; a bad percentage first.
  await page.getByRole("button", { name: "Add plan" }).click();
  form = page.getByRole("form", { name: "Add a payment plan" });
  await form.getByLabel("Plan name").fill("Fixed 24");
  await form.getByLabel("Deposit (%)").fill("120");
  await form.getByRole("button", { name: "Add plan" }).click();
  await expect(alert(page)).toHaveText("Please enter the deposit as a percentage from 0 to 100, for example 30.");
  await form.getByRole("button", { name: "More choices" }).click();
  await form.getByLabel("Deposit type").selectOption("Fixed amount");
  await form.getByLabel("Deposit (NGN)").fill("2,000,000");
  await form.getByLabel("Number of monthly instalments").fill("24");
  await form.getByLabel("Monthly amount").selectOption("A fixed amount each month");
  await form.getByLabel("Each instalment (NGN)").fill("500000");
  await form.getByRole("button", { name: "Add plan" }).click();
  await expect(form).toHaveCount(0);

  const plans = page.getByRole("list", { name: "Payment plans" });
  const twelve = plans.locator("li").filter({ hasText: "12 months" });
  await expect(twelve).toContainText("30% of the price");
  await expect(twelve).toContainText("12 monthly instalments, the balance split equally");
  const fixed = plans.locator("li").filter({ hasText: "Fixed 24" });
  await expect(fixed).toContainText("₦2,000,000");
  await expect(fixed).toContainText("24 monthly instalments of ₦500,000");

  // Edit: outright.
  await twelve.getByRole("button", { name: "Edit" }).click();
  form = page.getByRole("form", { name: "Edit 12 months" });
  await expect(form.getByLabel("Deposit (%)")).toHaveValue("30");
  await form.getByLabel("Plan name").fill("Outright");
  await form.getByLabel("Deposit (%)").fill("100");
  await form.getByLabel("Number of monthly instalments").fill("0");
  await form.getByRole("button", { name: "Save changes" }).click();
  const outright = plans.locator("li").filter({ hasText: "Outright" });
  await expect(outright).toContainText("Nothing more: paid in full");

  await outright.getByRole("button", { name: "Stop offering" }).click();
  await expect(outright).toContainText("Not offered");
  await expect(plans.locator("li").last()).toContainText("Outright");

  page.once("dialog", (dialog) => dialog.accept());
  await fixed.getByRole("button", { name: "Remove" }).click();
  await expect(plans.locator("li")).toHaveCount(1);

  await page.getByRole("link", { name: "Back to estates" }).click();
  await expect(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name })).toContainText("0 payment plans");
});

// P2-S4: property information on a phone.

test("an owner writes, approves, changes and re-approves property information; a draft can be discarded", async ({ page }) => {
  const name = `Info ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await page.goto("/estates/new");
  await field(page, "Estate name").fill(name);
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  // A payment plan to describe.
  await page.getByRole("link", { name: "Payment plans", exact: true }).click();
  await page.getByRole("button", { name: "Add plan" }).click();
  const planForm = page.getByRole("form", { name: "Add a payment plan" });
  await planForm.getByLabel("Plan name").fill("12 months");
  await planForm.getByLabel("Deposit (%)").fill("30");
  await planForm.getByRole("button", { name: "Add plan" }).click();
  await expect(planForm).toHaveCount(0);

  await page.getByRole("link", { name: "Property information", exact: true }).click();
  await expect(page.getByText("No approved information yet.")).toBeVisible();
  await page.getByRole("button", { name: "Write the information" }).click();

  let editor = page.getByRole("form", { name: "Edit draft version 1" });
  await editor.getByRole("button", { name: "Add price" }).click();
  const price = editor.getByRole("group", { name: "Price 1" });
  await price.getByLabel("Size", { exact: true }).fill("500 sqm");
  await price.getByLabel("Price (NGN)").fill("fifteen");
  await editor.getByRole("button", { name: "Save draft" }).click();
  await expect(alert(page)).toHaveText("Price 1: please enter the price as a number, for example 15000000.");
  await price.getByLabel("Price (NGN)").fill("15000000");

  await editor.getByRole("button", { name: "Add payment plan" }).click();
  const plan = editor.getByRole("group", { name: "Payment plan 1" });
  await plan.getByLabel("Plan").selectOption({ label: "12 months" });
  await expect(plan.getByLabel("How to describe it")).toHaveValue("30% of the price deposit, then 12 monthly instalments, the balance split equally");

  await editor.getByRole("button", { name: "Add title document" }).click();
  await editor.getByRole("group", { name: "Title document 1" }).getByLabel("Document").selectOption({ label: "Certificate of Occupancy (C of O)" });
  await editor.getByRole("group", { name: "Inspection days" }).getByLabel("Saturday").check();
  await editor.getByLabel("Times").fill("10am to 2pm");
  await editor.getByRole("button", { name: "Add question" }).click();
  const faq = editor.getByRole("group", { name: "Question 1" });
  await faq.getByLabel("Question", { exact: true }).fill("Is the land dry?");
  await faq.getByLabel("Answer").fill("Yes, all of it.");
  await editor.getByRole("button", { name: "Save draft" }).click();
  await expect(editor).toHaveCount(0);

  const draft = page.getByRole("region", { name: "Draft version 1" });
  await expect(draft).toContainText("Not used by the AI until approved.");
  await draft.getByRole("button", { name: "Review and approve" }).click();
  let review = page.getByRole("region", { name: "Review draft version 1" });
  await expect(review.getByRole("status")).toHaveText("This is the first version: everything below will be used.");
  await expect(review).toContainText("₦15,000,000");
  await review.getByRole("button", { name: "Approve this version" }).click();

  let approved = page.getByRole("region", { name: "Approved version 1" });
  await expect(approved).toContainText("₦15,000,000");
  await expect(approved).toContainText("Certificate of Occupancy (C of O)");
  await expect(approved).toContainText("Saturday · 10am to 2pm");
  await expect(approved).toContainText("Is the land dry?");

  // Change the price and approve version 2.
  await page.getByRole("button", { name: "Edit information" }).click();
  editor = page.getByRole("form", { name: "Edit draft version 2" });
  await expect(editor.getByRole("group", { name: "Price 1" }).getByLabel("Price (NGN)")).toHaveValue("15000000");
  await editor.getByRole("group", { name: "Price 1" }).getByLabel("Price (NGN)").fill("16000000");
  await editor.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("region", { name: "Draft version 2" }).getByRole("button", { name: "Review and approve" }).click();
  review = page.getByRole("region", { name: "Review draft version 2" });
  await expect(review.getByRole("status")).toHaveText("Changed since version 1: Prices");
  await review.getByRole("button", { name: "Approve this version" }).click();
  approved = page.getByRole("region", { name: "Approved version 2" });
  await expect(approved).toContainText("₦16,000,000");

  // Start version 3, save it and discard it. On a slow network the reload
  // after saving may still be fetching version 3 when it is discarded: its late
  // answer must not bring the discarded draft back (walkthrough 13.11,
  // 14 December 2026). Each version's details arrive 3 s late here.
  await page.getByRole("button", { name: "Edit information" }).click();
  let late = 0;
  await page.route(/\/api\/v1\/property-info\/[a-f0-9]{24}$/, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    late++;
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    await route.fulfill({ response });
    late--;
  });
  await page.getByRole("form", { name: "Edit draft version 3" }).getByRole("button", { name: "Save draft" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("region", { name: "Draft version 3" }).getByRole("button", { name: "Discard draft" }).click();
  await expect(page.getByRole("region", { name: "Draft version 3" })).toHaveCount(0);
  await expect.poll(() => late, { timeout: 15_000 }).toBe(0);
  await page.waitForTimeout(500);
  await expect(page.getByRole("region", { name: "Draft version 3" })).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const history = page.getByRole("list", { name: "Versions" }).locator("li");
  await expect(history).toHaveCount(3);
  await expect(history.nth(0)).toContainText("v3");
  await expect(history.nth(0)).toContainText("Discarded");
  await expect(history.nth(1)).toContainText("Approved");

  await page.getByRole("link", { name: "Back to estates" }).click();
  await expect(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name })).toContainText("Information v2 approved");
});

test("a sales rep sees only approved property information, with no way to change it", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await openSeededEstate(page, "Palm Grove Estate");
  await page.getByRole("link", { name: "Property information", exact: true }).click();
  const approved = page.getByRole("region", { name: "Approved version 1" });
  await expect(approved).toContainText("Certificate of Occupancy (C of O)");
  await expect(approved).toContainText("₦18,500,000");

  // An estate with a draft only shows nothing approved, and not the draft.
  await openSeededEstate(page, "Riverside Gardens");
  await page.getByRole("link", { name: "Property information", exact: true }).click();
  await expect(page.getByText("No approved information yet. Ask an Owner or Admin to add and approve it.")).toBeVisible();
  await expect(page.getByText("Launch price, to be confirmed")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Edit information|Write the information|Discard draft/ })).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Versions" })).toHaveCount(0);
});

// UI-M: on a tablet (800 px, with the navigation rail), on a small laptop
// (1024 px) and where the table starts (1280 px), no price, size or plot
// number is cut short.
for (const width of [800, 1024, 1280]) test(`at ${width} px, the owner's units list shows every price and size in full`, async ({ page }) => {
  await page.setViewportSize({ width, height: 1100 });
  await signedIn(page, SEEDED.owner);
  await openSeededEstate(page, "Palm Grove Estate");
  const list = page.getByRole("list", { name: "Units" }).filter({ visible: true });
  await expect(list.locator("li").first()).toBeVisible();
  const clipped = await list.evaluate((element) =>
    Array.from(element.querySelectorAll<HTMLElement>("li, li span, li p"))
      .filter((node) => node.tagName === "LI" || node.childElementCount === 0 || node.classList.contains("truncate"))
      .filter((node) => node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent?.trim())
  );
  expect(clipped).toEqual([]);
  await expect(list.locator("li").filter({ hasText: "A-1" }).first()).toContainText("₦15,000,000");
});
