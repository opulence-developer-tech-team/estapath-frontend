import { expect, test } from "@playwright/test";
import { latestEmail, SEEDED, signIn, uniqueEmail, greeting } from "./helpers";
import { clickSignOut } from "./signOut";

test("login works for each role, and each sees their own menu", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { name: greeting("Adaeze") })).toBeVisible();
  await expect(page.getByRole("link", { name: "Team", exact: true })).toBeVisible();
  await clickSignOut(page);

  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { name: greeting("Tunde") })).toBeVisible();
  await expect(page.getByRole("link", { name: "Team", exact: true })).toHaveCount(0);
});

test("an owner invites a sales rep, who accepts and signs in", async ({ page, browser, request }) => {
  const email = uniqueEmail("rep");
  await signIn(page, SEEDED.owner);
  await page.getByRole("link", { name: "Team", exact: true }).click();
  // Next keeps visited pages mounted but hidden (the sign-in form among
  // them), so fields are found inside the invite form only.
  const invite = page.locator("form", { has: page.getByRole("heading", { name: "Invite someone" }) });
  await invite.getByLabel("Email").fill(email);
  await invite.getByLabel("First name (optional)").fill("Kemi");
  await invite.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  const { link } = await latestEmail(request, email);
  const rep = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await rep.goto(link!.replace(/^https?:\/\/[^/]+/, ""));
  await expect(rep.getByRole("heading", { name: "Join Demo Estates Ltd" })).toBeVisible();
  await expect(rep.getByLabel("First name")).toHaveValue("Kemi");
  await rep.getByLabel("Last name").fill("Ade");
  await rep.getByLabel("Password", { exact: true }).fill("Str0ng!Passw0rd");
  await rep.getByLabel("Confirm password").fill("Str0ng!Passw0rd");
  await rep.getByRole("button", { name: "Join team" }).click();
  await expect(rep).toHaveURL(/\/dashboard/);
  await expect(rep.getByRole("heading", { name: greeting("Kemi") })).toBeVisible();
});

// P1-QA: Company and Support access showed their forms to a rep who typed
// the address; only Team (whose API call fails) said "no access".
test("a sales rep cannot open team, company or support access settings", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(page).toHaveURL(/\/dashboard/);
  for (const address of ["/settings/team", "/settings/organization", "/settings/support-access"]) {
    await page.goto(address);
    await expect(page.getByText("You do not have access to this.").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Save changes|Grant access|Send invitation/ })).toHaveCount(0);
  }
});

// P1-QA: on a slow network the permission box didn't tick until the server
// answered, so users tapped again and undid it.
test("a permission box ticks at once, before the server answers", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await page.getByRole("link", { name: "Team", exact: true }).click();
  const box = page.locator("li").filter({ hasText: "rep2@example.com" }).getByRole("checkbox", { name: "Export data" });
  await expect(box).not.toBeChecked();

  await page.route("**/api/v1/users/*/permissions", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await box.click();
  await expect(box).toBeChecked({ timeout: 1000 });
  await expect(page.locator("li").filter({ hasText: "rep2@example.com" })).toHaveAttribute("aria-busy", "false", { timeout: 10_000 });
  await page.unroute("**/api/v1/users/*/permissions");
  await page.reload();
  await expect(box).toBeChecked();
  await box.click();
  await expect(box).not.toBeChecked();
});
