import fs from "node:fs";
import path from "node:path";
import { BrowserContextOptions, expect, Locator, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { nextEmail, SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Every Phase 1, 2 and 3 screen, full page, at the project's size. Part 1 judged the
// first five; part 2 adds the rest. The run leaves no data behind: the
// invitation and the support grant it makes are revoked at the end.

const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

// WCAG AA text contrast on the screen as rendered (axe-core's
// color-contrast rule). Injected with evaluate, which the CSP allows.
const expectContrast = async (page: Page, name: string) => {
  await page.evaluate(AXE);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { nodes: { target: string[]; failureSummary: string }[] }[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "rule", values: ["color-contrast"] } });
    return result.violations.flatMap((violation) => violation.nodes.map((node) => `${node.target.join(" ")}: ${node.failureSummary}`));
  });
  expect(violations, `${name}: ${violations.join("\n")}`).toEqual([]);
};

const shot = async (page: Page, project: string, name: string) => {
  // From the top: a full-page shot taken while scrolled down draws the
  // sticky header in the middle of the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: path.join(DESIGN.outDir, project, `${name}.png`), fullPage: true });
  await expectContrast(page, name);
};

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
};

const signIn = async (page: Page, url: string, email: string, password: string) => {
  await page.goto(url);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("design screens", async ({ page, browser }, testInfo) => {
  test.setTimeout(240_000);
  const project = testInfo.project.name;
  const isPhone = project === "phone";
  const password = seedPassword();
  const options = { ...(testInfo.project.use as BrowserContextOptions), baseURL: WALKTHROUGH.appUrl };
  const guest = await (await browser.newContext(options)).newPage();
  const staff = await (await browser.newContext(options)).newPage();
  const stamp = `${project}-${Date.now().toString(36)}`;
  const invitee = `qa+design-${stamp}@example.com`;
  const reason = `QA design review ${stamp}`;

  // Signed out.
  await guest.goto("/sign-in");
  await expect(guest.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await settle(guest);
  await shot(guest, project, "1-sign-in");

  await guest.goto("/sign-up");
  await expect(guest.getByRole("button", { name: "Create account" })).toBeEnabled();
  await settle(guest);
  await shot(guest, project, "2-sign-up");

  await guest.goto(`/verify-email?email=${encodeURIComponent("ada@example.com")}`);
  await expect(guest.getByRole("button", { name: "Verify email" })).toBeEnabled();
  await settle(guest);
  await shot(guest, project, "6-verify-email");

  await guest.goto("/forgot-password");
  await expect(guest.getByRole("button", { name: "Send code" })).toBeEnabled();
  await settle(guest);
  await shot(guest, project, "7-forgot-password");

  await guest.goto(`/reset-password?email=${encodeURIComponent("ada@example.com")}`);
  await expect(guest.getByRole("button", { name: "Change password" })).toBeEnabled();
  await settle(guest);
  await shot(guest, project, "8-reset-password");

  // Company owner.
  await signIn(page, "/sign-in", SEEDED.owner, password);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible({ timeout: 20_000 });
  await settle(page);
  await shot(page, project, "3-dashboard");

  if (isPhone) {
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true }).filter({ visible: true })).toBeVisible();
    await page.screenshot({ path: path.join(DESIGN.outDir, project, "3b-account-menu.png") });
    await expectContrast(page, "3b-account-menu");
    await page.keyboard.press("Escape");
  }

  await page.getByRole("navigation").getByRole("link", { name: "Team", exact: true }).filter({ visible: true }).click();
  await expect(page.locator("li").filter({ hasText: SEEDED.rep }).filter({ visible: true }).first()).toBeVisible();
  await page.getByLabel("Email").filter({ visible: true }).fill(invitee);
  await page.getByLabel("First name (optional)").filter({ visible: true }).fill("Ngozi");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.locator("li").filter({ hasText: invitee }).filter({ visible: true })).toBeVisible();
  await settle(page);
  await shot(page, project, "4-team");

  const link = (await nextEmail(invitee, 0)).link ?? "";
  await guest.goto(link);
  await expect(guest.getByRole("heading", { name: /^Join / })).toBeVisible({ timeout: 20_000 });
  await settle(guest);
  await shot(guest, project, "9-accept-invite");

  await page.goto("/settings/organization");
  await expect(page.getByLabel("Company name")).toHaveValue(SEEDED.demoOrg);
  await settle(page);
  await shot(page, project, "10-company");

  await page.goto("/settings/security");
  await expect(page.getByRole("button", { name: "Sign out of all devices" })).toBeVisible();
  await settle(page);
  await shot(page, project, "11-security");

  await page.goto("/settings/support-access");
  await page.getByLabel("What do you need help with?").fill(reason);
  await page.getByRole("button", { name: "Grant access" }).click();
  await expect(page.locator("li").filter({ hasText: reason }).filter({ visible: true })).toBeVisible();
  await settle(page);
  await shot(page, project, "12-support-access");

  await page.goto("/settings/activity");
  await expect(page.getByRole("list", { name: "Activity log" }).locator("li").first()).toBeVisible();
  await settle(page);
  await shot(page, project, "13-activity-log");

  // Phase 2: the seeded estates (RUNBOOK §5). Forms are opened, never
  // saved; the editor and approve view use Riverside Gardens' seeded draft,
  // so the run changes nothing.
  const visible = (locator: Locator) => locator.filter({ visible: true }).first();
  const estateTab = async (label: string) => {
    await page.getByRole("navigation", { name: "Estate sections" }).getByRole("link", { name: label, exact: true }).click();
    await expect(page.getByRole("navigation", { name: "Estate sections" }).getByRole("link", { name: label, exact: true })).toHaveAttribute("aria-current", "page");
  };

  await page.goto("/estates");
  await expect(visible(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: "Palm Grove Estate" }))).toBeVisible();
  await settle(page);
  await shot(page, project, "18-estates");

  await visible(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: "Palm Grove Estate" })).click();
  await expect(page.getByRole("list", { name: "Units" }).locator("li")).toHaveCount(12);
  await settle(page);
  await shot(page, project, "19-estate-units");

  await page.getByRole("button", { name: "Add unit", exact: true }).click();
  await expect(page.getByRole("form", { name: "Add a plot or unit" })).toBeVisible();
  await settle(page);
  await shot(page, project, "20-unit-form");
  await page.getByRole("form", { name: "Add a plot or unit" }).getByRole("button", { name: "Cancel" }).click();

  // P2-FIX: a phone row opened (its actions); the desktop table shows them anyway.
  const b2 = page.getByRole("list", { name: "Units" }).locator("li").filter({ hasText: "B-2" }).first();
  const toggle = b2.locator("button[aria-expanded]");
  if (await toggle.count()) await toggle.click();
  await expect(page.getByRole("group", { name: "Actions for B-2" })).toBeVisible();
  await page.getByLabel("Search by plot number").filter({ visible: true }).fill("B");
  await expect(page.getByRole("list", { name: "Units" }).locator("li")).toHaveCount(4);
  await settle(page);
  await shot(page, project, "27-units-search-and-actions");

  await estateTab("Payment plans");
  await expect(page.getByRole("list", { name: "Payment plans" }).locator("li")).toHaveCount(3);
  await settle(page);
  await shot(page, project, "21-payment-plans");

  await page.getByRole("button", { name: "Add plan", exact: true }).click();
  await expect(page.getByRole("form", { name: "Add a payment plan" })).toBeVisible();
  await settle(page);
  await shot(page, project, "22-plan-form");

  await estateTab("Property information");
  await expect(page.getByRole("region", { name: "Approved version 1" })).toBeVisible();
  await settle(page);
  await shot(page, project, "23-property-information");

  await page.goto("/estates");
  await visible(page.getByRole("list", { name: "Estates" }).locator("li").filter({ hasText: "Riverside Gardens" })).click();
  await estateTab("Property information");
  await page.getByRole("button", { name: "Continue editing" }).click();
  await expect(page.getByRole("form", { name: /^Edit draft version \d+$/ })).toBeVisible();
  await settle(page);
  await shot(page, project, "24-information-editor");

  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Review and approve" }).click();
  await expect(page.getByRole("region", { name: /^Review draft version \d+$/ })).toBeVisible();
  await settle(page);
  await shot(page, project, "25-information-review");

  await page.goto("/estates/new");
  await expect(visible(page.getByRole("button", { name: "Add estate" }))).toBeEnabled();
  await settle(page);
  await shot(page, project, "26-estate-form");

  // P2-FIX: the API can't reach its database (a 503, played by the browser).
  const estatesApi = (url: URL) => url.pathname === "/api/v1/estates";
  await page.route(estatesApi, (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "unavailable", description: "Service temporarily unavailable, please try again.", data: null }),
    })
  );
  await page.goto("/estates");
  await expect(visible(page.getByRole("button", { name: "Try again" }))).toBeVisible();
  await settle(page);
  await shot(page, project, "28-service-unavailable");
  await page.unroute(estatesApi);

  // Phase 3: buyers, a buyer's page and its forms, inspections, campaigns.
  // Forms are opened, never saved: the shots leave no data behind.
  const buyerRows = page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).first();
  await page.goto("/buyers");
  await expect(buyerRows.getByRole("listitem").first()).toBeVisible();
  await settle(page);
  await shot(page, project, "29-buyers");

  await page.goto("/buyers/new");
  await expect(visible(page.getByRole("button", { name: "Add buyer" }))).toBeEnabled();
  await visible(page.getByText("More details")).click();
  await settle(page);
  await shot(page, project, "30-buyer-form");

  const openBuyer = async (name: string) => {
    await page.goto(`/buyers?search=${encodeURIComponent(name)}`);
    await visible(page.getByLabel("Search by name or phone number")).fill(name);
    await buyerRows.getByRole("link").filter({ hasText: name }).first().click();
    await expect(visible(page.getByRole("heading", { level: 1, name }))).toBeVisible();
    await expect(visible(page.getByRole("region", { name: "Timeline" })).getByRole("listitem").first()).toBeVisible();
  };
  await openBuyer("Halima Musa");
  await settle(page);
  await shot(page, project, "31-buyer-page");

  const timeline = visible(page.getByRole("region", { name: "Timeline" }));
  await timeline.getByRole("group", { name: "Add to the timeline" }).getByRole("button", { name: "Call", exact: true }).click();
  await visible(page.getByRole("region", { name: "Inspections" })).getByRole("button", { name: "Book inspection" }).click();
  await settle(page);
  await shot(page, project, "32-buyer-call-and-booking-forms");

  await openBuyer("Yusuf Abdullahi");
  const booked = visible(page.getByRole("region", { name: "Inspections" })).getByRole("listitem").filter({ hasText: "Booked" }).first();
  await booked.getByRole("button", { name: "Completed" }).click();
  await expect(booked.getByRole("form", { name: "How did it go?" })).toBeVisible();
  await settle(page);
  await shot(page, project, "33-inspection-outcome-form");

  await page.goto("/inspections");
  await expect(visible(page.getByRole("heading", { level: 1, name: "Inspections" }))).toBeVisible();
  await expect(page.getByText("Loading inspections…")).toHaveCount(0);
  await settle(page);
  await shot(page, project, "34-inspections");

  await page.goto("/campaigns");
  const campaignList = page.getByRole("list", { name: "Campaigns" }).filter({ visible: true }).first();
  await expect(campaignList.getByText("TK-01", { exact: true })).toBeVisible();
  await settle(page);
  await shot(page, project, "35-campaigns");

  await campaignList.getByRole("link").filter({ hasText: "TikTok December" }).first().click();
  const links = visible(page.getByRole("region", { name: "Links and QR codes" }));
  await expect(links.getByRole("listitem").first()).toBeVisible();
  await links.getByRole("listitem").first().getByRole("button", { name: "QR code" }).click();
  await expect(links.getByRole("img").first()).toBeVisible();
  await settle(page);
  await shot(page, project, "36-campaign-page");

  await page.goto("/campaigns/new");
  await expect(visible(page.getByRole("button", { name: "Add campaign" }))).toBeEnabled();
  await settle(page);
  await shot(page, project, "37-campaign-form");

  // P3-UI: the dashboard as a sales rep sees it (their own buyers only), and
  // a company with no buyers yet (Second Homes has none seeded).
  const rep = await (await browser.newContext(options)).newPage();
  await signIn(rep, "/sign-in", SEEDED.rep, password);
  await expect(rep.getByRole("heading", { name: "Needs attention" })).toBeVisible({ timeout: 20_000 });
  await settle(rep);
  await shot(rep, project, "38-dashboard-rep");

  const newCompany = await (await browser.newContext(options)).newPage();
  await signIn(newCompany, "/sign-in", SEEDED.owner2, password);
  await expect(newCompany.getByRole("heading", { name: "Your dashboard fills in as buyers arrive" })).toBeVisible({ timeout: 20_000 });
  await settle(newCompany);
  await shot(newCompany, project, "39-dashboard-empty");

  // Platform staff.
  await signIn(staff,"/platform-admin/login", SEEDED.platformAdmin, password);
  await expect(staff.getByRole("heading", { name: "Organisations", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(staff.locator("main li").first()).toBeVisible();
  await settle(staff);
  await shot(staff, project, "5-platform-organisations");

  await staff.goto("/platform-admin/health");
  await expect(staff.getByText("Database", { exact: true })).toBeVisible();
  await settle(staff);
  await shot(staff, project, "14-platform-health");

  await staff.goto("/platform-admin/support");
  const grant = staff.locator("li").filter({ hasText: reason });
  await expect(grant).toBeVisible();
  await settle(staff);
  await shot(staff, project, "15-platform-support");

  await grant.getByRole("link", { name: /Open team/ }).click();
  await expect(staff.getByRole("note")).toBeVisible();
  await expect(staff.locator("li").filter({ hasText: SEEDED.rep }).first()).toBeVisible();
  await settle(staff);
  await shot(staff, project, "16-platform-support-team");

  await staff.goto("/platform-admin/log");
  await expect(staff.getByRole("list", { name: "Platform log" }).locator("li").first()).toBeVisible();
  await settle(staff);
  await shot(staff, project, "17-platform-log");

  // Leave no live access or invitation behind (including any an earlier,
  // failed run left).
  const revokeAll = async (rows: Locator) => {
    const live = rows.filter({ has: page.getByRole("button", { name: "Revoke" }) });
    for (let left = await live.count(); left > 0; left -= 1) {
      await live.first().getByRole("button", { name: "Revoke" }).click();
      await expect(live).toHaveCount(left - 1);
    }
  };
  await page.goto("/settings/support-access");
  const granted = page.getByRole("region", { name: "Access you've granted" }).locator("li").filter({ hasText: "QA design review" });
  await expect(granted.filter({ hasText: reason })).toBeVisible();
  await revokeAll(granted);
  await page.goto("/settings/team");
  const invitations = page.getByRole("region", { name: "Pending invitations" }).locator("li").filter({ hasText: "qa+design-" });
  await expect(invitations.filter({ hasText: invitee })).toBeVisible();
  await revokeAll(invitations);
});
