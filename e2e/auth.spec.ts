import { expect, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { latestEmail, SEEDED, signIn, uniqueEmail, greeting, openMenu, menuLabels } from "./helpers";
import { clickSignOut } from "./signOut";
import { arrived } from "./streamedPage";

const SEED_PASSWORD = SEEDED.password;

const PASSWORD = "Str0ng!Passw0rd";

test("a developer signs up, verifies their email and sets up their company next", async ({ page, request }) => {
  const email = uniqueEmail("owner");
  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name"));
  await page.getByLabel("Company name").fill("Palm Grove Homes");
  await expect(page.getByLabel("Currency")).toHaveValue("NGN");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Obi");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page).toHaveURL(/\/verify-email/);
  const { code } = await latestEmail(request, email);
  await page.getByLabel("Code").fill(code!);
  await page.getByRole("button", { name: "Verify email" }).click();

  // Part 8.2: a new company's Owner lands in setup, and can look around first.
  await expect(page).toHaveURL(/\/setup/);
  await expect(page.getByRole("heading", { level: 1, name: "Your first estate" })).toBeVisible();
  await page.getByRole("link", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: greeting("Ada") })).toBeVisible();
  expect(await menuLabels(page)).toContain("Team");
});

test("signed-out visitors are sent to sign in, then back to the page they asked for", async ({ page }) => {
  await page.goto("/settings/security");
  await expect(page).toHaveURL(/\/sign-in\?redirectTo=%2Fsettings%2Fsecurity/);
  await page.getByLabel("Email").fill("owner@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill("E2e!Passw0rd");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/settings\/security/);
});

// P1-SEC regression: once every page was rendered per request (for the CSP
// nonce), "/" redirected inside the page instead of with HTTP 307. The
// browser's router then remembered "/dashboard → sign-in", and signing in
// went straight back to the sign-in form.
test("opening the app at / and signing in lands on the dashboard", async ({ page }) => {
  const opened = await page.goto("/");
  expect(opened!.request().redirectedFrom()).not.toBeNull();
  await expect(page).toHaveURL(/\/sign-in\?redirectTo=%2Fdashboard/);
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
});

test("a wrong password shows an error and stays on sign-in", async ({ page }) => {
  await signIn(page, "owner@example.com", "Wrong!Passw0rd");
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
});

// UI-M G: step-by-step sign-in never tells whether an account exists. The
// email step asks the server nothing; every well-formed email reaches the
// password step; a wrong password reads the same for an unknown email as for
// a real account's. "Use another email" goes back with the email kept.
test("step-by-step sign-in never reveals whether an account exists", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (request.url().startsWith(E2E.apiUrl)) apiCalls.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");

  const answers: string[] = [];
  for (const email of [`nobody-${Date.now()}@example.com`, SEEDED.owner]) {
    apiCalls.length = 0;
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByTestId("sign-in-email")).toHaveText(email);
    await expect(page.getByLabel("Password", { exact: true })).toBeFocused();
    expect(apiCalls, "the email step sends nothing").toEqual([]);

    await page.getByLabel("Password", { exact: true }).fill("Wrong!Passw0rd");
    await page.getByRole("button", { name: "Sign in" }).click();
    const alert = page.locator("p[role=alert]").filter({ visible: true });
    await expect(alert).toBeVisible();
    answers.push((await alert.textContent()) ?? "");
    expect(apiCalls).toEqual(["POST /api/v1/auth/login"]);

    await page.getByRole("button", { name: "Use another email" }).click();
    await expect(page.getByLabel("Email")).toHaveValue(email);
    await expect(page.getByLabel("Email")).toBeFocused();
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  }
  expect(answers).toEqual(["Email or password is incorrect.", "Email or password is incorrect."]);
});

test("sign out ends the session", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  await expect(page).toHaveURL(/\/today/);
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in/);
});

// P1-QA (security): Next keeps visited pages mounted, so after signing out
// the sign-in form still held the email and password; one tap signed the
// next person on a shared phone into the previous account.
test("after signing out, the sign-in form is empty", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  await expect(page).toHaveURL(/\/today/);
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in/);
  const visible = { visible: true };
  // Step-by-step sign-in (UI-M G): back on the email step, empty, with no
  // password field on the page at all.
  await expect(page.getByLabel("Email").filter(visible)).toHaveValue("");
  await expect(page.getByLabel("Password", { exact: true }).filter(visible)).toHaveCount(0);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Please enter a valid email address.")).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("after signing out of the platform console, its sign-in form is empty", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill("admin@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/platform-admin\/login/);
  // UI-M G: back on an empty email step, with no password field at all.
  await expect(page.getByLabel("Email").filter({ visible: true })).toHaveValue("");
  await expect(page.getByLabel("Password", { exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(page.getByTestId("sign-in-email")).toHaveCount(0);
});

// P1-QA: signing out made the signed-in layout reload the session, which
// failed and sent the user to /sign-in?redirectTo=… with "Your session has
// ended" in the page.
test("signing out from a settings page is a clean sign-out, not an expired session", async ({ page }) => {
  const sessionChecks: string[] = [];
  await signIn(page, "owner@example.com");
  await openMenu(page, "Team");
  await expect(page.getByRole("heading", { name: "Team" }).first()).toBeVisible();
  page.on("request", (request) => {
    if (/\/auth\/(me|refresh)$/.test(request.url())) sessionChecks.push(request.url());
  });
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.waitForTimeout(1500);
  expect(sessionChecks).toEqual([]);
  await expect(page.getByText("Your session has ended")).toHaveCount(0);
});

test("a user resets a forgotten password with the emailed code", async ({ page, request }) => {
  // A fresh account, so the seeded passwords stay as they are.
  const email = uniqueEmail("reset");
  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name"));
  await page.getByLabel("Company name").fill("Reset Homes");
  await page.getByLabel("First name").fill("Bola");
  await page.getByLabel("Last name").fill("Ade");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  // The sign-up code was sent moments ago; a reset code waits out the
  // 30-second resend cooldown.
  await page.waitForTimeout(31_000);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page).toHaveURL(/\/reset-password/);

  const { code } = await latestEmail(request, email);
  const newPassword = "N3w!Passw0rd!";
  await page.getByLabel("Code").fill(code!);
  await page.getByLabel("New password", { exact: true }).fill(newPassword);
  await page.getByLabel("Confirm new password").fill(newPassword);
  await page.getByRole("button", { name: "Change password" }).click();

  await expect(page).toHaveURL(/\/sign-in\?passwordChanged/);
  await signIn(page, email, newPassword);
  await expect(page).toHaveURL(/\/dashboard/);
});

// P1-QA: opening the app (/) goes through /sign-in, so Back after signing in
// showed a signed-in user a bare sign-in form. It now says they're signed in.
test("Back after signing in tells a signed-in user so, with a way on", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/sign-in/);
  // Opens sign-in again (a link or a typed address): one more history entry.
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("rep2@example.com");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/today/);
  await page.goBack();
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByText("You're already signed in.")).toBeVisible();
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/today/);
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
});

// P1-QA regression: the sign-in page once trusted the account kept in the
// tab, so a device signed out from elsewhere bounced straight back into the
// app (and was refused again) instead of staying on sign-in.
test("a device signed out from elsewhere stays on sign-in", async ({ page, browser }) => {
  const other = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  for (const device of [page, other]) {
    await signIn(device, "owner2@example.com");
    await expect(device).toHaveURL(/\/dashboard/);
  }
  page.on("dialog", (dialog) => dialog.accept());
  await openMenu(page, "Security");
  await page.getByRole("button", { name: "Sign out of all devices" }).click();
  await expect(page).toHaveURL(/\/sign-in/);

  const visits: string[] = [];
  other.on("framenavigated", (frame) => {
    if (frame === other.mainFrame()) visits.push(new URL(frame.url()).pathname);
  });
  await openMenu(other, "Team");
  await expect(other).toHaveURL(/\/sign-in/);
  await other.waitForTimeout(4000);
  await expect(other).toHaveURL(/\/sign-in/);
  await expect(other.getByRole("button", { name: "Continue" })).toBeVisible();
  await expect(other.getByText("You're already signed in.")).toHaveCount(0);
  // Team once (the click), then sign-in: no bouncing back into the app.
  expect(visits.filter((path) => path === "/settings/team").length).toBeLessThanOrEqual(1);
});

// P1-QA regression: on a slow network the sign-in page's session check
// answered after the user had signed in and moved on, and pulled them back
// to the dashboard.
test("a slow session check on the sign-in page doesn't pull the user back", async ({ page }) => {
  await signIn(page, "owner2@example.com");
  await expect(page).toHaveURL(/\/dashboard/);
  let delayed = false;
  await page.route("**/api/v1/auth/me", async (route) => {
    if (!delayed) {
      delayed = true;
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    await route.continue();
  });
  await signIn(page, "owner2@example.com");
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
  await openMenu(page, "Team");
  await expect(page.getByRole("heading", { name: "Team" }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/settings\/team/);
  await page.waitForTimeout(6000);
  await expect(page).toHaveURL(/\/settings\/team/);
});
