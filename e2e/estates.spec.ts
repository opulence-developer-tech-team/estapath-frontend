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
