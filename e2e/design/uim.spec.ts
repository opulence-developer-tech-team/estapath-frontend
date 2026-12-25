import fs from "node:fs";
import path from "node:path";
import { BrowserContextOptions, expect, Locator, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// UI-M: the five screens of the Material-inspired pass (sign-in, dashboard,
// buyers, a buyer's page, a payment's page), before and after, with every
// WCAG 2.1 A/AA axe rule. Seeded records are only looked at; nothing seeded
// changes.
//
//   DESIGN_SET=ui-m DESIGN_SHOTS=before|after npm run design:shots

const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const axeViolations = async (page: Page) => {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
  });
};

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
};

const visible = (locator: Locator) => locator.filter({ visible: true }).first();

const results: Record<string, string[]> = {};

test("UI-M screens", async ({ page, browser }, testInfo) => {
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  const outDir = path.join(DESIGN.outDir, project);
  fs.mkdirSync(outDir, { recursive: true });

  // Full page, from the top. Every shot is also checked with axe; the five
  // after-screens must have none (the before-screens are recorded as found).
  // On a phone the navigation bar and the FAB are fixed to the screen, so a
  // full-page picture would draw them part-way down; each phone screen is
  // shot as the screen shows it, plus the whole page (-full) for its content.
  const shot = async (target: Page, name: string, { axe = true, fullPage = true, loaded = true } = {}) => {
    await settle(target);
    // Every part of the page has arrived (no loading placeholders left).
    if (loaded) await expect(target.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
    await target.evaluate(() => window.scrollTo(0, 0));
    await target.evaluate(() => Promise.all(document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity).map((animation) => animation.finished)));
    const phoneScreen = project === "phone" && fullPage;
    await saveShot(await target.screenshot({ fullPage: fullPage && !phoneScreen }), path.join(outDir, `${name}.webp`));
    if (phoneScreen) {
      // The whole page's content, without the fixed bar and FAB drawn part-way down.
      // (Set through the DOM: the app's CSP refuses injected style tags.)
      const fixed = '[aria-label="Main"], [data-testid="fab"]';
      await target.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
      await saveShot(await target.screenshot({ fullPage: true }), path.join(outDir, `${name}-full.webp`));
      await target.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
    }
    if (!axe) return;
    results[name] = await axeViolations(target);
  };

  const options = { ...(testInfo.project.use as BrowserContextOptions), baseURL: WALKTHROUGH.appUrl };
  const guest = await (await browser.newContext(options)).newPage();
  await guest.goto("/sign-in");
  await expect(guest.getByRole("button", { name: "Continue" })).toBeEnabled();
  await shot(guest, "1-sign-in");
  if (process.env.DESIGN_SHOTS === "after" && project === "phone") fs.writeFileSync(path.join(outDir, "touch-targets-sign-in.json"), `${JSON.stringify(await smallTargets(guest), null, 2)}\n`);

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible({ timeout: 30_000 });
  await shot(page, "2-dashboard");

  const buyerRows = visible(page.getByRole("list", { name: "Buyers" }));
  await page.goto("/buyers");
  await expect(buyerRows.getByRole("listitem").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, "3-buyers");

  const openBuyer = async (name: string) => {
    await page.goto(`/buyers?search=${encodeURIComponent(name)}`);
    await visible(page.getByLabel("Search by name or phone number")).fill(name);
    await buyerRows.getByRole("link").filter({ hasText: name }).first().click();
    await expect(visible(page.getByRole("heading", { level: 1, name }))).toBeVisible({ timeout: 30_000 });
    await expect(visible(page.getByRole("region", { name: "Timeline" })).getByRole("listitem").first()).toBeVisible({ timeout: 30_000 });
  };
  // A buyer with no sale yet: the phone's main action is "Record a sale".
  await openBuyer("Halima Musa");
  await shot(page, "4-buyer-page");
  // The 8 px grid on a card shared with other screens (uim: variant): 24 px from 640 px up, 16 px on a phone.
  if (process.env.DESIGN_SHOTS === "after") {
    const padding = await visible(page.getByRole("region", { name: "Stage" })).evaluate((element) => getComputedStyle(element).paddingTop);
    expect(padding).toBe(project === "phone" ? "16px" : "24px");
  }
  if (process.env.DESIGN_SHOTS === "after" && project === "phone") fs.writeFileSync(path.join(outDir, "touch-targets-buyer.json"), `${JSON.stringify(await smallTargets(page), null, 2)}\n`);

  // A seeded payment waiting to be verified, with its receipt (looked at only).
  await openBuyer("Sola Martins");
  await visible(page.getByRole("region", { name: "Sales" })).getByRole("list").getByRole("link").first().click();
  await expect(visible(page.getByRole("region", { name: "Payments" })).getByRole("listitem").first()).toBeVisible({ timeout: 30_000 });
  await visible(page.getByRole("region", { name: "Payments" })).getByRole("link", { name: "₦500,000" }).click();
  await expect(visible(page.getByRole("region", { name: "Receipt" })).getByRole("img")).toBeVisible({ timeout: 30_000 });
  await shot(page, "5-payment-page");
  if (process.env.DESIGN_SHOTS === "after" && project === "phone") fs.writeFileSync(path.join(outDir, "touch-targets-payment.json"), `${JSON.stringify(await smallTargets(page), null, 2)}\n`);

  if (process.env.DESIGN_SHOTS === "after") await afterOnly(page, browser, options, project, shot);

  fs.writeFileSync(path.join(outDir, "axe.json"), `${JSON.stringify(results, null, 2)}\n`);
});

type Shot = (target: Page, name: string, options?: { axe?: boolean; fullPage?: boolean; loaded?: boolean }) => Promise<void>;

// On a phone, every control of a UI-M screen is at least 48 × 48 px (inline
// links inside a sentence excepted). Returns the ones that aren't.
const smallTargets = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("a, button, select, input:not([type=checkbox]):not([type=radio]), summary, [role=button]"))
      .filter((element) => element.closest("[data-ui-m], nav, header, [data-testid=fab]"))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return false;
        if (getComputedStyle(element).display === "inline") return false;
        return box.height < 47.5 || (element.matches("button, [role=button]") && box.width < 47.5);
      })
      .map((element) => `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(element.getBoundingClientRect().width)}×${Math.round(element.getBoundingClientRect().height)}`)
  );

// The patterns themselves: the More sheet, the rail, the FAB, the snackbar
// with Undo on a stage move (on this run's own QA buyer), loading shapes.
const afterOnly = async (page: Page, browser: import("@playwright/test").Browser, options: BrowserContextOptions, project: string, shot: Shot) => {
  const isPhone = project === "phone";
  const small: Record<string, string[]> = {};

  if (isPhone) {
    for (const [name, url] of [
      ["2-dashboard", "/dashboard"],
      ["3-buyers", "/buyers"],
    ] as const) {
      await page.goto(url);
      await settle(page);
      small[name] = await smallTargets(page);
    }
    await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("dialog", { name: "More" })).toBeVisible();
    await shot(page, "6-more-sheet", { fullPage: false });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "More" })).toBeHidden();
  } else {
    // A tablet in portrait: the navigation rail.
    const tablet = await (await browser.newContext({ ...options, viewport: { width: 800, height: 1100 } })).newPage();
    await tablet.goto("/sign-in");
    await tablet.getByLabel("Email").fill(SEEDED.owner);
    await tablet.getByRole("button", { name: "Continue" }).click();
    await tablet.getByLabel("Password", { exact: true }).fill(seedPassword());
    await tablet.getByRole("button", { name: "Sign in" }).click();
    await expect(tablet.getByRole("heading", { name: "Needs attention" })).toBeVisible({ timeout: 30_000 });
    await shot(tablet, "6-tablet-rail", { fullPage: false });
    await tablet.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More" }).click();
    await expect(tablet.getByRole("dialog", { name: "More" })).toBeVisible();
    await shot(tablet, "7-tablet-more-sheet", { fullPage: false });
  }

  // Loading shapes: the buyers list while its answer is held back. Doc 10
  // §8: the web server reads the list now; with the access cookie expired it
  // can't, so the browser refreshes the session and reads the list itself,
  // and that read is held (a real case: the cookie lasts 15 minutes).
  await page.context().clearCookies({ name: "estapath_at" });
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/v1/buyers?*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/buyers");
  await expect(page.getByTestId("skeleton")).toBeVisible();
  await shot(page, "8-buyers-loading", { axe: false, fullPage: false, loaded: false });
  release();
  await expect(page.getByTestId("skeleton")).toBeHidden({ timeout: 30_000 });
  await page.unroute("**/api/v1/buyers?*");

  // The snackbar after a stage move, with Undo (a QA buyer of this run).
  const name = `QA UI-M ${project} ${Date.now().toString(36)}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  if (isPhone) {
    await page.goto("/buyers");
    await page.getByTestId("fab").click();
  } else {
    await page.goto("/buyers/new");
  }
  await visible(page.getByLabel("Full name")).fill(name);
  await visible(page.getByLabel("Phone number")).fill(phone);
  await visible(page.getByLabel("Where did they come from?")).selectOption({ label: "Instagram" });
  await visible(page.getByRole("button", { name: "Add buyer" })).click();
  await expect(visible(page.getByRole("heading", { level: 1, name }))).toBeVisible({ timeout: 30_000 });
  const stage = visible(page.getByRole("region", { name: "Stage" }));
  await stage.getByLabel("Move to").selectOption({ label: "Contacted" });
  await stage.getByRole("button", { name: "Move" }).click();
  const snackbar = page.getByTestId("snackbar");
  await expect(snackbar).toContainText("Moved to Contacted.");
  await expect(snackbar.getByRole("button", { name: "Undo" })).toBeVisible();
  // The FAB fades out while it would cover the Stage form (and back in when
  // it wouldn't); take the shot once that 150 ms fade has finished, never
  // half-way through it.
  await expect
    .poll(() => page.getByTestId("fab").evaluateAll((all) => all.every((e) => ["0", "1"].includes(getComputedStyle(e).opacity))))
    .toBe(true);
  await shot(page, "9-snackbar-undo", { fullPage: false });
  await snackbar.getByRole("button", { name: "Undo" }).click();
  await expect(snackbar).toContainText("Moved back to Enquiry.");
  const timeline = visible(page.getByRole("region", { name: "Timeline" }));
  await expect(timeline.getByText("Moved from Contacted to Enquiry")).toBeVisible({ timeout: 30_000 });
  await expect(timeline.getByText("Moved from Enquiry to Contacted")).toBeVisible();

  if (isPhone) {
    // The FAB steps aside while it would cover a form button.
    await page.evaluate(() => window.scrollTo(0, 0));
    small["4-buyer-page (QA buyer)"] = await smallTargets(page);
  }
  fs.writeFileSync(path.join(DESIGN.outDir, project, "touch-targets.json"), `${JSON.stringify(small, null, 2)}\n`);
};
