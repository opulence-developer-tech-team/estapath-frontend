import { expect, test } from "@playwright/test";
import { SEEDED } from "./helpers";

test("a platform admin signs in, sees organisations and system health", async ({ page }) => {
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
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
  await page.getByRole("button", { name: "Continue" }).click();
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

// P1-QA: on slow 3G the page's first (unfiltered) list arrived after the
// admin's search and replaced the results.
test("a search result isn't replaced by an older list that arrives late", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();

  // The next unfiltered list is slow; the search right after it is not.
  await page.route("**/api/v1/platform-admin/organizations?page=1", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.reload();
  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill("second homes");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toHaveCount(0);
});

test("an organisation user's session does not open the platform console", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
});

// The owner, 27 December 2026: support staff look, they don't change.
test("support staff see the organisations, with nothing to change them by", async ({ page }) => {
  const signedInAs = async (email: string) => {
    await page.goto("/platform-admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Demo Estates Ltd")).toBeVisible();
  };
  const changes = page.getByRole("button", { name: /^(Suspend|Reactivate|AI allowance|Create|Invite)/ });
  await signedInAs("support@example.com");
  await expect(changes).toHaveCount(0);
  await expect(page.getByLabel("Owner's email")).toHaveCount(0);
  await page.context().clearCookies();
  await signedInAs(SEEDED.platformAdmin);
  await expect(changes).not.toHaveCount(0);
});
