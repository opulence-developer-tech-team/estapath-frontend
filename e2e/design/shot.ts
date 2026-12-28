import path from "node:path";
import { expect, Page } from "@playwright/test";
import { axeViolations, clippedChoices, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { saveShot } from "../shotFile";
import { sheet, shown } from "../walkthrough/today";

// One picture of Today, and every design check on it (axe WCAG 2.1 A/AA,
// "e.g." placeholders, clipped figures; on a phone 48 px touch targets and
// nothing under the FAB). Each shots file has its own checks.
export type Check = "axe" | "touchTargets" | "underFab" | "placeholders" | "clipped";
export type Checks = Record<Check, Record<string, string[]>>;
export const noChecks = (): Checks => ({ axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} });

export const shotOf = (checks: Checks) => async (page: Page, project: string, name: string) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter(shown)).toHaveCount(0);
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  // A sheet is looked at as it covers the screen; a page from its top, in full.
  const open = await sheet(page).count();
  if (open) {
    await page.waitForTimeout(400);
    await saveShot(await page.screenshot(), file());
  } else {
    await page.evaluate(() => window.scrollTo(0, 0));
    const fixed = '[data-nav-bar], [data-testid="fab"]';
    if (project === "phone") await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await saveShot(await page.screenshot({ fullPage: true }), file());
    if (project === "phone") await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = [...(await clippedFigures(page)), ...(await clippedChoices(page))];
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    if (!open) checks.underFab[name] = await textUnderFab(page);
  }
};
