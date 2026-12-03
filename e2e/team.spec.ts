import { expect, test } from "@playwright/test";
import { latestEmail, SEEDED, signIn, uniqueEmail } from "./helpers";

test("login works for each role, and each sees their own menu", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { name: "Welcome, Adaeze" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Team", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();

  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { name: "Welcome, Tunde" })).toBeVisible();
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
  await expect(rep.getByRole("heading", { name: "Welcome, Kemi" })).toBeVisible();
});

test("a sales rep cannot open team settings", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/settings/team");
  await expect(page.getByText("You do not have access to this.").first()).toBeVisible();
});
