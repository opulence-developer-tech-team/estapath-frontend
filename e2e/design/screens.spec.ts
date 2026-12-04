import fs from "node:fs";
import path from "node:path";
import { expect, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";

// The five screens the design is judged on (P1-UI step 4), full page.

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
  await page.screenshot({ path: path.join(DESIGN.outDir, project, `${name}.png`), fullPage: true });
  await expectContrast(page, name);
};

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
};

test("design screens", async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const password = seedPassword();

  await page.goto("/sign-in");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
  await settle(page);
  await shot(page, project, "1-sign-in");

  await page.goto("/sign-up");
  await expect(page.getByRole("button", { name: "Create account" })).toBeEnabled();
  await settle(page);
  await shot(page, project, "2-sign-up");

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Welcome", { timeout: 20_000 });
  await settle(page);
  await shot(page, project, "3-dashboard");

  await page.getByRole("navigation").getByRole("link", { name: "Team", exact: true }).click();
  await expect(page.locator("li").filter({ hasText: SEEDED.rep }).filter({ visible: true }).first()).toBeVisible();
  await settle(page);
  await shot(page, project, "4-team");

  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
  await expect(page.locator("main li").first()).toBeVisible();
  await settle(page);
  await shot(page, project, "5-platform-organisations");
});
