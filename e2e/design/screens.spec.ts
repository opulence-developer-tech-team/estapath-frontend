import fs from "node:fs";
import path from "node:path";
import { BrowserContextOptions, expect, Locator, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { navTo, nextEmail, openMainAction, SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// Every Phase 1–4 screen, full page, at the project's size. Part 1 judged the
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

// Every WCAG 2 A and AA rule (Phase 4 screens): zero violations.
const expectAxe = async (page: Page, name: string) => {
  await page.evaluate(AXE);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
  });
  expect(violations, `${name}: ${violations.join("\n")}`).toEqual([]);
};

// P4-S5: no money figure is wider than its card, and none breaks in the middle.
const expectFiguresFit = async (scope: Locator, name: string) => {
  const spilled = await scope.evaluate((root) =>
    Array.from(root.querySelectorAll("p, span"))
      .filter((element) => /^₦[\d,.]+$/.test(element.textContent?.trim() ?? ""))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        const card = element.parentElement!.getBoundingClientRect();
        const lineHeight = parseFloat(getComputedStyle(element).lineHeight) || 24;
        return box.right > card.right + 1 || element.scrollWidth > element.clientWidth + 1 || box.height > lineHeight * 1.5;
      })
      .map((element) => element.textContent!.trim())
  );
  expect(spilled, `${name}: money wider than its card or on two lines`).toEqual([]);
};

// UI-M (after shots): every screen also gets the full WCAG 2.1 A/AA check,
// the "e.g." placeholder check (B4) and a check that no amount or area is
// cut short; on a phone, also the 48 px touch-target check and nothing
// under the FAB at the end of the page.
// Collected per run and checked once at the end.
const AFTER = process.env.DESIGN_SHOTS === "after";
const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

const shot = async (page: Page, project: string, name: string) => {
  // From the top: a full-page shot taken while scrolled down draws the
  // sticky header in the middle of the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  if (AFTER) {
    // Every part of the page has arrived (no loading placeholders left).
    await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  }
  if (AFTER && project === "phone") {
    // The screen as seen, then the whole page without the fixed navigation
    // bar and FAB drawn part-way down it (set through the DOM: the CSP
    // refuses injected style tags).
    await saveShot(await page.screenshot(), file());
    const fixed = '[data-nav-bar], [data-testid="fab"]';
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await saveShot(await page.screenshot({ fullPage: true }), file("-full"));
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  } else {
    await saveShot(await page.screenshot({ fullPage: true }), file());
  }
  await expectContrast(page, name);
  if (AFTER) {
    checks.axe[name] = await axeViolations(page);
    checks.placeholders[name] = await fieldPlaceholders(page);
    checks.clipped[name] = await clippedFigures(page);
    if (project === "phone") {
      checks.touchTargets[name] = await smallTargets(page);
      checks.underFab[name] = await textUnderFab(page);
    }
  }
};

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
};

const signIn = async (page: Page, url: string, email: string, password: string) => {
  await page.goto(url);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

test("design screens", async ({ page, browser }, testInfo) => {
  // Ten minutes: about 50 screens on each size, against the hosted test database.
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  const isPhone = project === "phone";
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];
  const password = seedPassword();
  const options = { ...(testInfo.project.use as BrowserContextOptions), baseURL: WALKTHROUGH.appUrl };
  const guest = await (await browser.newContext(options)).newPage();
  const staff = await (await browser.newContext(options)).newPage();
  const stamp = `${project}-${Date.now().toString(36)}`;
  const invitee = `qa+design-${stamp}@example.com`;
  const reason = `QA design review ${stamp}`;

  // Signed out.
  await guest.goto("/sign-in");
  await expect(guest.getByRole("button", { name: "Continue" })).toBeEnabled();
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
  await expectFiguresFit(page.locator('section[aria-labelledby="key-numbers"]'), "3-dashboard");

  if (isPhone) {
    await page.getByRole("button", { name: "Account menu" }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true }).filter({ visible: true })).toBeVisible();
    await saveShot(await page.screenshot(), path.join(DESIGN.outDir, project, "3b-account-menu.webp"));
    await expectContrast(page, "3b-account-menu");
    await page.keyboard.press("Escape");
  }

  await navTo(page, "Team");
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
  await expect(page.getByRole("list", { name: "Units" }).locator("li")).toHaveCount(18);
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
  await expect(page.getByRole("list", { name: "Units" }).locator("li")).toHaveCount(6);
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

  // Phase 4: collections, sales, payments and their forms, on seeded data,
  // read only: forms are opened, never saved, and nothing seeded changes.
  const shot4 = async (target: Page, name: string) => {
    await settle(target);
    await shot(target, project, name);
    await expectAxe(target, name);
  };
  await page.goto("/collections");
  await expect(visible(page.getByRole("list", { name: /Overdue buyers/ })).getByRole("link").first()).toBeVisible();
  await shot4(page, "40-collections");

  const openSale = async (buyer: string) => {
    await openBuyer(buyer);
    // The sale's row, not the "Record a sale" link in the card's header.
    await visible(page.getByRole("region", { name: "Sales" })).getByRole("list").getByRole("link").first().click();
    await expect(visible(page.getByRole("region", { name: "Where it stands" }))).toBeVisible();
    await expect(visible(page.getByRole("region", { name: "Payments" })).getByRole("listitem").first()).toBeVisible();
  };
  await openSale("Sola Martins");
  await shot4(page, "41-sale-overdue");
  await expectFiguresFit(visible(page.getByRole("region", { name: "Where it stands" })), "41-sale-overdue");

  await openSale("Bola Adebayo");
  const asOf = visible(page.getByRole("region", { name: "Where it stood on a day" }));
  await asOf.getByRole("button", { name: "Show" }).click();
  await expect(asOf.getByRole("region")).toBeVisible();
  await shot4(page, "42-sale-as-of");

  await openBuyer("Rita Ugo");
  await openMainAction(page, "Record a sale");
  const saleForm = visible(page.getByRole("form", { name: "Record a sale" }));
  await saleForm.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unitSelect = saleForm.getByLabel("Unit", { exact: true });
  await expect(unitSelect.locator("option")).not.toHaveCount(1);
  await unitSelect.selectOption({ index: 1 });
  await saleForm.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await saleForm.getByRole("button", { name: "Show the schedule" }).click();
  await expect(saleForm.getByRole("region", { name: "The schedule" })).toBeVisible();
  await shot4(page, "43-sale-form");

  await page.goto("/payments");
  await expect(visible(page.getByRole("list", { name: "To verify" })).getByRole("listitem").first()).toBeVisible();
  await expect(visible(page.getByRole("list", { name: "To verify" })).getByRole("img").first()).toBeVisible();
  await shot4(page, "44-payments-to-verify");

  await page.goto("/payments?list=unmatched");
  await expect(visible(page.getByRole("list", { name: "Unmatched" })).getByRole("listitem").first()).toBeVisible();
  await shot4(page, "45-payments-unmatched");

  await page.goto("/payments/new");
  await expect(visible(page.getByRole("form", { name: "Record a payment" }))).toBeVisible();
  await shot4(page, "46-record-payment");

  await openSale("Sola Martins");
  await visible(page.getByRole("region", { name: "Payments" })).getByRole("link", { name: "₦500,000" }).click();
  await expect(visible(page.getByRole("region", { name: "Receipt" })).getByRole("img")).toBeVisible();
  await shot4(page, "47-payment-page");

  await openSale("Kunle Adeyemi");
  await visible(page.getByRole("region", { name: "Payments" })).getByRole("list").getByRole("link").first().click();
  // A confirmed payment: where its ₦15,500,000 went, each figure in its card.
  await expect(page.locator('section[aria-labelledby="payment-figures"]')).toBeVisible();
  await expectFiguresFit(page.locator('section[aria-labelledby="payment-figures"]'), "Kunle's payment");
  await visible(page.getByRole("link", { name: "Refund: pay money back" })).click();
  await expect(visible(page.getByRole("form", { name: "Refund money" }))).toBeVisible();
  await shot4(page, "48-refund-form");

  // P3-UI fix (b): a buyer's stage shows once, in the header, not again in the stage card.
  await openBuyer("Bola Adebayo");
  await expect(page.locator("header").getByText("Paying instalments", { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(visible(page.getByRole("region", { name: "Stage" })).getByText("Paying instalments", { exact: true })).toHaveCount(0);

  // P3-UI fix (a): on desktop the small key-number cards keep their own
  // height; only the stage card is tall.
  if (!isPhone) {
    await page.goto("/dashboard");
    const small = visible(page.getByRole("link", { name: /New buyers this month/ }));
    const stages = visible(page.getByRole("list", { name: "Buyers by stage" }));
    await expect(stages).toBeVisible();
    const smallBox = await small.boundingBox();
    const stageBox = await stages.boundingBox();
    // (UI-M: 24 px card padding on the 8 px grid makes a small card about
    // 170 px; still not stretched to the stage card.)
    expect(smallBox!.height).toBeLessThan(200);
    expect(smallBox!.height).toBeLessThan(stageBox!.height + 80);
    // P4-S5: the money figure on one line, however large (it once broke as "₦19 / 8,37 / 5,00 / 0").
    const collected = visible(page.getByRole("link", { name: /Collected this month/ })).getByText(/^₦[\d,]+$/);
    const lineBox = await collected.boundingBox();
    expect(lineBox!.height).toBeLessThan(40);
  }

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

  if (AFTER) {
    for (const [kind, found] of Object.entries(checks)) {
      if (kind !== "axe" && kind !== "placeholders" && kind !== "clipped" && project !== "phone") continue;
      fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
    }
    const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([name, list]) => `${kind} ${name}: ${list.join("; ")}`));
    expect(failures, failures.join("\n")).toEqual([]);
  }
});
