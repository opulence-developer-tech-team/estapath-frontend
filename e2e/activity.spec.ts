import { Browser, expect, Page, test } from "@playwright/test";
import { latestEmail, SEEDED, signIn, uniqueEmail, greeting, openMenu } from "./helpers";
import { arrived } from "./streamedPage";

// P1-QA2: the activity log, the platform's support access and platform log
// screens, the account summary in the header, and pending invitations
// refreshing when the page regains focus.

const PASSWORD = "Str0ng!Passw0rd";

const platformSignIn = async (page: Page) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
};

// A new company whose owner is signed in on its own page.
const newOwner = async (browser: Browser, request: Parameters<typeof latestEmail>[0]) => {
  const page = await (await browser.newContext()).newPage();
  const email = uniqueEmail("activity-owner");
  const company = `Activity Homes ${Date.now()}`;
  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name", { exact: true }));
  await page.getByLabel("Company name", { exact: true }).fill(company);
  await page.getByLabel("First name").fill("Kemi");
  await page.getByLabel("Last name").fill("Adé");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await page.getByLabel("Code").fill((await latestEmail(request, email)).code!);
  await page.getByRole("button", { name: "Verify email" }).click();
  // Part 8.2: a new company starts in setup.
  await page.getByRole("link", { name: "Look around first" }).click();
  await expect(page.getByRole("heading", { name: greeting("Kemi") })).toBeVisible();
  return { page, email, company };
};

test("the header names the company and the role", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, SEEDED.owner);
  const summary = page.getByTestId("account-summary");
  await expect(summary).toContainText("Demo Estates Ltd");
  await expect(summary).toContainText("Owner/Admin");
});

test("the owner's activity log names who did what, filters by type and pages", async ({ browser, request }) => {
  const { page } = await newOwner(browser, request);
  await openMenu(page, "Team");
  const invite = page.locator("form", { has: page.getByRole("heading", { name: "Invite someone" }) });
  const invited: string[] = [];
  for (let i = 0; i < 3; i++) {
    const email = uniqueEmail(`invitee-${i}`);
    invited.push(email);
    await invite.getByLabel("Email").fill(email);
    await invite.getByRole("button", { name: "Send invitation" }).click();
    await expect(page.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  }

  await openMenu(page, "Activity log");
  const log = page.getByRole("list", { name: "Activity log" });
  await expect(log.getByText("Signed up")).toBeVisible();
  await expect(log.locator("li").filter({ hasText: "Signed up" })).toContainText("Kemi Adé");
  await expect(log.getByText(`Invited ${invited[2]} as Sales rep`)).toBeVisible();

  await page.getByLabel("Show", { exact: true }).selectOption({ label: "Invitations" });
  await expect(log.locator("li")).toHaveCount(3);
  await page.getByLabel("Show", { exact: true }).selectOption({ label: "Support access" });
  await expect(page.getByText("Nothing of this type yet.")).toBeVisible();
});

test("platform support access opens a read-only team, and the views are in both logs", async ({ browser, request, page }) => {
  const owner = await newOwner(browser, request);
  await openMenu(owner.page, "Support access");
  await owner.page.getByLabel("Support person", { exact: true }).selectOption({ label: "Platform Admin" });
  await owner.page.getByLabel("What do you need help with?").fill("Check my team");
  await owner.page.getByRole("button", { name: "Grant access" }).click();
  await expect(owner.page.getByText("Access granted.")).toBeVisible();

  await platformSignIn(page);
  // The platform console has its own menu (not the app's).
  await page.getByRole("link", { name: "Support access", exact: true }).click();
  const grant = page.locator("li").filter({ hasText: owner.company }).filter({ visible: true });
  await expect(grant).toContainText("Check my team");
  await grant.getByRole("link", { name: /Open team \(read-only\)/ }).click();
  await expect(page.getByRole("heading", { name: `${owner.company}: team` })).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Read-only");
  await expect(page.getByText(owner.email)).toBeVisible();

  await openMenu(owner.page, "Activity log");
  await owner.page.getByLabel("Show", { exact: true }).selectOption({ label: "Support access" });
  const log = owner.page.getByRole("list", { name: "Activity log" });
  await expect(log.locator("li").filter({ hasText: "Viewed your team (read-only)" }).first()).toContainText("Platform Admin (Estapath support)");
  await expect(log.getByText("Granted support access to Platform Admin: “Check my team”")).toBeVisible();

  await page.getByRole("link", { name: "Platform log", exact: true }).click();
  const platformLog = page.getByRole("list", { name: "Platform log" });
  await expect(platformLog.getByText(`Viewed ${owner.company}'s team (support access, read-only)`).first()).toBeVisible();
});

test("pending invitations refresh when the Team page regains focus", async ({ browser, request }) => {
  const { page } = await newOwner(browser, request);
  await openMenu(page, "Team");
  const email = uniqueEmail("focus");
  const invite = page.locator("form", { has: page.getByRole("heading", { name: "Invite someone" }) });
  await invite.getByLabel("Email").fill(email);
  await invite.getByRole("button", { name: "Send invitation" }).click();
  const pending = page.locator("section").filter({ hasText: "Pending invitations" });
  await expect(pending.getByText(email)).toBeVisible();

  const joiner = await (await browser.newContext()).newPage();
  await joiner.goto((await latestEmail(request, email)).link!);
  await joiner.getByLabel("First name").fill("Focus");
  await joiner.getByLabel("Last name").fill("Tester");
  await joiner.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await joiner.getByLabel("Confirm password").fill(PASSWORD);
  await joiner.getByRole("button", { name: "Join team" }).click();
  await expect(joiner).toHaveURL(/\/today/);

  // Still listed until the owner comes back to the page.
  await expect(pending.getByText(email)).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(pending.getByText(email)).toHaveCount(0);
});

test("a filter's slow answer arriving after the next filter's doesn't replace it", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await page.goto("/settings/activity");
  const log = page.getByRole("list", { name: "Activity log" });
  await expect(log.locator("li").first()).toBeVisible();

  // The Company details answer (the seeded company's creation, at least) is
  // held back until Support access has answered.
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === "/api/v1/audit-events" && url.searchParams.get("entity") === "organization",
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 }
  );
  await page.getByLabel("Show", { exact: true }).selectOption({ label: "Company details" });
  await page.getByLabel("Show", { exact: true }).selectOption({ label: "Support access" });
  await expect(page.getByText("Nothing of this type yet.")).toBeVisible();
  const late = page.waitForResponse((res) => res.url().includes("entity=organization"));
  release();
  await late;
  await page.waitForTimeout(300);
  await expect(page.getByText("Nothing of this type yet.")).toBeVisible();
  await expect(log).toHaveCount(0);
});

// 6 December 2026 (production walkthrough, step 26.3): after a new filter
// was chosen, the previous filter's list stayed on screen, not marked busy
// and with Older enabled, until the new request began. Older then took the
// old list's cursor into the new filter and skipped entries. The list now
// shows only an answer for the filter and page chosen; until it arrives,
// Loading.
test("while a new filter loads, the previous filter's list and its Older button aren't shown", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await page.goto("/settings/activity");
  const log = page.getByRole("list", { name: "Activity log" });
  await expect(log.locator("li").first()).toBeVisible();

  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(
    (url) => url.pathname === "/api/v1/audit-events" && url.searchParams.get("entity") === "organization",
    async (route) => {
      await held;
      await route.continue();
    },
    { times: 1 }
  );
  await page.getByLabel("Show", { exact: true }).selectOption({ label: "Company details" });
  await expect(page.getByText("Loading…")).toBeVisible();
  await expect(log).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Older" })).toHaveCount(0);

  const answer = page.waitForResponse((res) => res.url().includes("entity=organization"));
  release();
  await answer;
  await expect(log.locator("li").first()).toBeVisible();
  await expect(log).toHaveAttribute("aria-busy", "false");
});
