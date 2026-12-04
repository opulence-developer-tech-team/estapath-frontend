import { expect, Page, test } from "@playwright/test";
import { SEEDED, signIn } from "./helpers";

// Visited pages stay mounted but hidden, so fields and messages are looked
// up among the visible ones only.
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
const alert = (page: Page) => page.locator("p[role=alert]").filter({ visible: true });
const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: /^Welcome, / })).toBeVisible();
};

// P2-S1: estates on a phone.

test("an owner adds an estate, edits it, archives and restores it", async ({ page }) => {
  const name = `Palm Grove ${Date.now()}`;
  await signedIn(page, SEEDED.owner);
  await page.getByRole("link", { name: "Estates", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();

  await page.getByRole("link", { name: "Add estate" }).click();
  await field(page, "Estate name").fill(name);
  await field(page, "State or region").selectOption("Lagos");
  await field(page, "City or town").fill("Ibeju-Lekki");
  await field(page, "Area").fill("Eleko");
  await field(page, "Map link (optional)").fill("https://maps.example.com/palm");
  await field(page, "Description (optional)").fill("Dry land near the expressway.");
  await page.getByRole("button", { name: "Add estate" }).click();

  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(page.getByText("Eleko, Ibeju-Lekki, Lagos")).toBeVisible();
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
  await field(page, "Map link (optional)").fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(alert(page)).toHaveText("The map link must start with https://.");
});

test("a sales rep sees the estates but can't add or change them", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await page.getByRole("link", { name: "Estates", exact: true }).filter({ visible: true }).click();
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

  // Edit the price, reserve, filter.
  const a2 = units.locator("li").filter({ hasText: "A-2" });
  await a2.getByRole("button", { name: "Edit" }).click();
  const edit = page.getByRole("form", { name: "Edit A-2" });
  await expect(edit.getByLabel("Price (NGN)")).toHaveValue("15000000");
  await edit.getByLabel("Price (NGN)").fill("16500000.50");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(a2).toContainText("₦16,500,000.50");

  await a2.getByRole("button", { name: "Reserve" }).click();
  await expect(a2).toContainText("Reserved");
  const filters = page.getByRole("group", { name: "Show units" });
  await filters.getByRole("button", { name: /^Reserved \d/ }).click();
  await expect(units.locator("li")).toHaveCount(1);
  await filters.getByRole("button", { name: /^All \d/ }).click();
  await expect(units.locator("li")).toHaveCount(2);

  page.once("dialog", (dialog) => dialog.accept());
  await units.locator("li").filter({ hasText: "A-10" }).getByRole("button", { name: "Remove" }).click();
  await expect(units.locator("li")).toHaveCount(1);

  // The estates list counts them.
  await page.getByRole("link", { name: "Back to estates" }).click();
  await expect(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: name })).toContainText("1 unit · 0 available");
});

test("a sales rep sees units and prices but no unit actions", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await page.getByRole("link", { name: "Estates", exact: true }).filter({ visible: true }).click();
  await page.getByRole("list", { name: "Estates" }).locator("li").first().click();
  await expect(page.getByRole("heading", { name: "Plots and units" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add unit" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Reserve" })).toHaveCount(0);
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
