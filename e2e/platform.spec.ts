import { expect, test } from "@playwright/test";
import { SEEDED } from "./helpers";

test("a platform admin signs in, sees organisations and system health", async ({ page }) => {
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();

  await page.getByRole("link", { name: "Health" }).click();
  await expect(page.getByRole("heading", { name: "System health" })).toBeVisible();
  await expect(page.getByText("up").first()).toBeVisible();
});

// P1-QA: only the newest 25 organisations were reachable. The API pages are
// tested in the backend; this checks the search a platform admin uses.
test("a platform admin finds an organisation by name", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();

  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill("second homes");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toHaveCount(0);

  await search.getByLabel("Search by company name").fill("No Such Company");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText('No organisations match "No Such Company".')).toBeVisible();
});

test("an organisation user's session does not open the platform console", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
});
