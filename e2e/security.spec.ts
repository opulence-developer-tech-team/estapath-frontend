import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { latestEmail, SEEDED, signIn, uniqueEmail, greeting, openMenu } from "./helpers";
import { arrived } from "./streamedPage";

// P1-SEC: security headers on every page, and text people type is always
// shown as text.

const PASSWORD = "Str0ng!Passw0rd";

// Next keeps visited pages mounted but hidden, so only the visible field.
const visibleField = (page: Page, label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });

// Each would run code if it ever reached the page as markup.
const SCRIPT = "<script>alert(1)</script>";
const IMG = '<img src=x onerror="alert(1)">';
const SVG = '"><svg onload=alert(1)>';
const LINK = "javascript:alert(1)";

// Fails the test if anything typed ever runs: a dialog, or an element the
// payloads would create.
const guard = (page: Page) => {
  page.on("dialog", (dialog) => {
    throw new Error(`a dialog opened: ${dialog.message()}`);
  });
};

const expectNothingInjected = async (page: Page) => {
  expect(await page.locator("img[src='x'], svg[onload], script:text('alert(1)')").count()).toBe(0);
  expect(await page.locator("a[href^='javascript:']").count()).toBe(0);
};

const cspViolations = (page: Page) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) violations.push(message.text());
  });
  return violations;
};

test("every page has a strict CSP with a fresh nonce, and the app runs under it", async ({ page }) => {
  const violations = cspViolations(page);
  const first = await page.goto("/sign-in");
  const csp = first!.headers()["content-security-policy"];
  const nonce = csp.match(/'nonce-([^']+)'/)![1];

  const scriptSrc = csp.split("; ").find((part) => part.startsWith("script-src "))!;
  expect(scriptSrc).toContain(`'nonce-${nonce}'`);
  expect(scriptSrc).not.toContain("unsafe-inline");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).toContain(`connect-src 'self' ${new URL(E2E.apiUrl).origin}`);

  const headers = first!.headers();
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
  expect(headers["x-frame-options"]).toBe("DENY");

  // Every script in the page as served carries this request's nonce (the
  // chunks they load later are trusted through 'strict-dynamic').
  const scripts = (await first!.text()).match(/<script\b[^>]*>/g) ?? [];
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((tag) => !tag.includes(`nonce="${nonce}"`))).toEqual([]);

  // A new request, a new nonce.
  const second = await page.goto("/sign-up");
  expect(second!.headers()["content-security-policy"]).not.toContain(nonce);

  // The app works under the policy: sign in and open each settings page.
  await signIn(page, SEEDED.owner);
  await expect(page).toHaveURL(/\/dashboard/);
  for (const name of ["Team", "Company", "Support access", "Security"]) {
    await openMenu(page, name);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(violations).toEqual([]);
});

// P1-SEC (ZAP): on slow 3G someone can tap Sign in before the page's
// JavaScript has loaded. The browser then submits the form itself, which used
// to be a GET with the password in the address (history, server logs).
test("a form submitted before the page's JavaScript loads never puts the password in the address", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const path of ["/sign-in", "/platform-admin/login"]) {
    await page.goto(path);
    // UI-M G: step-by-step sign-in. Before the JavaScript loads only the
    // email step exists, so there is no password field to submit at all;
    // its button can't be pressed yet, and Enter doesn't submit either.
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
    await page.getByLabel("Email").fill(SEEDED.owner);
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
    await page.getByLabel("Email").press("Enter");
    await page.waitForTimeout(500);
    await page.waitForLoadState();
    expect(page.url()).not.toContain("password");
    expect(page.url()).not.toContain(encodeURIComponent(SEEDED.owner));
    expect(page.url()).not.toContain(SEEDED.owner);
  }
  await context.close();
});

test("Next's static files are sent with nosniff", async ({ page }) => {
  const scripts: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/_next/static/")) scripts.push(response.headers()["x-content-type-options"] ?? "missing");
  });
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.every((value) => value === "nosniff")).toBe(true);
  const favicon = await page.request.get("/favicon.ico");
  expect(favicon.headers()["x-content-type-options"]).toBe("nosniff");
});

test("what people type in every text field is shown as plain text", async ({ page, browser, request }) => {
  guard(page);

  // Sign-up: company, first and last name.
  const email = uniqueEmail("xss");
  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name"));
  await visibleField(page, "Company name").fill(IMG);
  await page.getByLabel("First name").fill(SCRIPT);
  await page.getByLabel("Last name").fill(LINK);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await page.getByLabel("Code").fill((await latestEmail(request, email)).code!);
  await page.getByRole("button", { name: "Verify email" }).click();

  // Setup (Part 8.2): the estate's name comes back as text in its next step,
  // from the words kept on this phone, and on the last screen.
  await visibleField(page, "Estate name").fill(LINK);
  await page.reload();
  await expect(visibleField(page, "Estate name")).toHaveValue(LINK);
  await expectNothingInjected(page);
  await page.getByRole("button", { name: "Save and go on" }).click();
  await visibleField(page, "Plot or house numbers").fill(IMG);
  await expectNothingInjected(page);
  await page.getByRole("link", { name: "Look around first" }).click();
  await expect(page.getByRole("heading", { name: greeting(SCRIPT) })).toBeVisible();
  await expectNothingInjected(page);

  // Company settings: the name is shown in the field as typed; a new one saves.
  await openMenu(page, "Company");
  await expect(visibleField(page, "Company name")).toHaveValue(IMG);
  await visibleField(page, "Company name").fill(SVG);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Company details saved.")).toBeVisible();
  await page.reload();
  await expect(visibleField(page, "Company name")).toHaveValue(SVG);
  await expectNothingInjected(page);

  // Team: an invitation with a scripted first name; the invitee sees the
  // company name as text.
  await openMenu(page, "Team");
  const invite = page.locator("form", { has: page.getByRole("heading", { name: "Invite someone" }) });
  const inviteeEmail = uniqueEmail("xss-invitee");
  await invite.getByLabel("Email").fill(inviteeEmail);
  await invite.getByLabel("First name (optional)").fill(IMG);
  await invite.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(`Invitation sent to ${inviteeEmail}.`)).toBeVisible();
  await expectNothingInjected(page);

  const invitee = await (await browser.newContext()).newPage();
  guard(invitee);
  await invitee.goto((await latestEmail(request, inviteeEmail)).link!);
  await expect(invitee.getByRole("heading", { name: `Join ${SVG}` })).toBeVisible();
  await expect(invitee.getByLabel("First name")).toHaveValue(IMG);
  await expectNothingInjected(invitee);

  // Support access: the reason is listed as text.
  await openMenu(page, "Support access");
  await page.getByLabel("What do you need help with?").fill(SCRIPT);
  await page.getByRole("button", { name: "Grant access" }).click();
  await expect(page.getByText("Access granted.")).toBeVisible();
  await expect(page.getByText(SCRIPT, { exact: false }).first()).toBeVisible();
  await expectNothingInjected(page);

  // Estates (Phase 2): name, area and description are shown as text.
  await openMenu(page, "Estates");
  await page.getByRole("link", { name: "Add estate" }).click();
  await page.getByLabel("Estate name").fill(SCRIPT);
  await page.getByRole("button", { name: "Add an address, map or description (optional)" }).click();
  await page.getByLabel("Area").fill(LINK);
  await page.getByLabel("Description (optional)").fill(IMG);
  await page.getByRole("button", { name: "Add estate" }).click();
  await expect(page.getByRole("heading", { level: 1, name: SCRIPT })).toBeVisible();

  // Units: the plot number is shown as text.
  await page.getByRole("button", { name: "Add unit" }).click();
  await page.getByLabel("Plot or unit number").fill(IMG);
  await page.getByLabel("Size", { exact: true }).fill("500");
  await page.getByLabel("Price (NGN)").fill("1500000");
  await page.getByRole("button", { name: "Add unit" }).click();
  await expect(page.getByRole("list", { name: "Units" }).getByText(IMG, { exact: true })).toBeVisible();
  await expectNothingInjected(page);

  // Payment plans: the plan name is shown as text.
  await page.getByRole("link", { name: "Payment plans", exact: true }).click();
  await page.getByRole("button", { name: "Add plan" }).click();
  await page.getByLabel("Plan name").fill(SCRIPT);
  await page.getByLabel("Deposit (%)").fill("30");
  await page.getByRole("button", { name: "Add plan" }).click();
  await expect(page.getByRole("list", { name: "Payment plans" }).getByText(SCRIPT, { exact: true })).toBeVisible();
  await expectNothingInjected(page);

  // Property information: questions and answers are shown as text, in the
  // editor, on the approve view and once approved.
  await page.getByRole("link", { name: "Property information", exact: true }).click();
  await page.getByRole("button", { name: "Write the information" }).click();
  await page.getByRole("button", { name: "Add question" }).click();
  await page.getByLabel("Question", { exact: true }).fill(IMG);
  await page.getByLabel("Answer", { exact: true }).fill(SCRIPT);
  await page.getByLabel("How to describe the location").fill(LINK);
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Review and approve" }).click();
  await expect(page.getByRole("region", { name: "Review draft version 1" }).getByText(SCRIPT, { exact: true })).toBeVisible();
  await expectNothingInjected(page);
  await page.getByRole("button", { name: "Approve this version" }).click();
  const approved = page.getByRole("region", { name: "Approved version 1" });
  await expect(approved.getByText(IMG, { exact: true })).toBeVisible();
  await expect(approved.getByText(LINK, { exact: true })).toBeVisible();
  await expect(approved.getByRole("link")).toHaveCount(0);
  await expectNothingInjected(page);

  await page.getByRole("link", { name: "About", exact: true }).click();
  await expect(page.getByRole("region", { name: "About" }).getByText(IMG)).toBeVisible();
  await expectNothingInjected(page);

  // Buyers (Phase 3): name, notes, interests and the next action are shown
  // as text on the buyer, in the list and on the timeline.
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(SCRIPT);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByLabel("Next action").fill(SVG);
  await page.getByText("More details").click();
  await page.getByLabel("What they're looking for").fill(LINK);
  await page.getByLabel("Notes").fill(IMG);
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: SCRIPT })).toBeVisible();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details.getByText(IMG, { exact: true })).toBeVisible();
  await expect(details.getByText(LINK, { exact: false })).toBeVisible();
  await expect(details.getByRole("link")).toHaveCount(0);
  await expectNothingInjected(page);
  // Notes and call notes on the timeline.
  const buyerTimeline = page.getByRole("region", { name: "Timeline" });
  await buyerTimeline.getByRole("button", { name: "Note" }).click();
  await buyerTimeline.getByLabel("Note", { exact: true }).fill(SCRIPT);
  await buyerTimeline.getByRole("button", { name: "Add note" }).click();
  await expect(buyerTimeline.getByRole("listitem").getByText(SCRIPT, { exact: true })).toBeVisible();
  await buyerTimeline.getByRole("button", { name: "Call" }).click();
  await buyerTimeline.getByLabel("What was said (optional)").fill(IMG);
  await buyerTimeline.getByRole("button", { name: "Log call" }).click();
  await expect(buyerTimeline.getByRole("listitem").getByText(IMG, { exact: true })).toBeVisible();
  await expectNothingInjected(page);
  // Inspections: the estate name, concerns and outcome notes as text.
  const visits = page.getByRole("region", { name: "Inspections" });
  await visits.getByRole("button", { name: "Book inspection" }).click();
  await visits.getByLabel("Estate").selectOption({ label: SCRIPT });
  await visits.getByLabel("When").fill(new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10) + "T10:00");
  await visits.getByRole("button", { name: "Book", exact: true }).click();
  const visit = visits.getByRole("listitem").first();
  await expect(visit.getByText(SCRIPT, { exact: false }).first()).toBeVisible();
  const buyerUrl = page.url();
  await page.goto("/inspections");
  await expect(page.getByRole("main").getByText(SCRIPT, { exact: false }).first()).toBeVisible();
  await expectNothingInjected(page);
  await page.goto(buyerUrl);
  await visit.getByRole("button", { name: "Completed" }).click();
  await visit.getByLabel("Concerns raised (optional)").fill(LINK);
  await visit.getByLabel("Notes (optional)").fill(IMG);
  await visit.getByRole("button", { name: "Save outcome" }).click();
  await expect(visit.getByText(IMG, { exact: true })).toBeVisible();
  await expect(visit.getByRole("link")).toHaveCount(0);
  await expectNothingInjected(page);
  await page.goto("/buyers");
  const buyerRows = page.getByRole("list", { name: "Buyers" });
  await expect(buyerRows.getByText(SCRIPT, { exact: true })).toBeVisible();
  await expect(buyerRows.getByText(SVG, { exact: false })).toBeVisible();
  await expectNothingInjected(page);

  // Campaigns (Phase 3): name, WhatsApp message and link name as text.
  await page.goto("/campaigns/new");
  await page.getByLabel("Campaign name").fill(SCRIPT);
  await page.getByLabel("Platform").selectOption({ label: "Instagram" });
  await page.getByLabel("WhatsApp number").fill("0803 100 2000");
  await page.getByLabel("WhatsApp message (optional)").fill(IMG);
  await page.getByRole("button", { name: "Add campaign" }).click();
  await expect(page.getByRole("heading", { level: 1, name: SCRIPT })).toBeVisible();
  await expect(page.getByRole("region", { name: "Summary" }).getByText(IMG, { exact: false })).toBeVisible();
  const campaignLinks = page.getByRole("region", { name: "Links and QR codes" });
  await campaignLinks.getByLabel("Where it appears").fill(SVG);
  await campaignLinks.getByRole("button", { name: "Add link" }).click();
  await expect(campaignLinks.getByRole("list", { name: "Links" }).getByText(SVG, { exact: true })).toBeVisible();
  await expectNothingInjected(page);
  await page.goto("/campaigns");
  await expect(page.getByRole("list", { name: "Campaigns" }).getByText(SCRIPT, { exact: true })).toBeVisible();
  await expectNothingInjected(page);
});

test("the platform console shows typed company names as plain text", async ({ page }) => {
  guard(page);
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();

  const name = `${IMG} ${Date.now()}`;
  await visibleField(page, "Company name").fill(name);
  await page.getByLabel("Owner's email").fill(uniqueEmail("xss-owner"));
  await page.getByLabel("Owner's first name (optional)").fill(SCRIPT);
  await page.getByRole("button", { name: "Create and invite owner" }).click();
  await expect(page.getByText("Organisation created and owner invited.")).toBeVisible();

  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill(name);
  await search.getByRole("button", { name: "Search" }).click();
  // Exact: its "First hour" button names the company too, for screen readers.
  await expect(page.getByText(name, { exact: true })).toBeVisible();
  await expectNothingInjected(page);
});
