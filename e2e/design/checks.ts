import fs from "node:fs";
import { Page } from "@playwright/test";

// Checks the design shots run on every screen (UI-M). Each returns what is
// wrong, as text, so a run can collect them all and fail once at the end.

const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

// Every WCAG 2.0 and 2.1 A and AA rule (axe-core). Injected with evaluate,
// which the app's CSP allows.
export const axeViolations = async (page: Page) => {
  await page.evaluate(AXE);
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
    const result = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return result.violations.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`);
  });
};

// On a phone, every control is at least 48 × 48 px (Material 3 touch target);
// inline links inside a sentence are left alone. Returns the ones that aren't.
export const smallTargets = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("a, button, select, input:not([type=checkbox]):not([type=radio]), summary, [role=button]"))
      .filter((element) => !element.closest("dialog:not([open])"))
      .filter((element) => {
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return false;
        if (getComputedStyle(element).display === "inline") return false;
        return box.height < 47.5 || (element.matches("button, [role=button]") && box.width < 47.5);
      })
      .map((element) => `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(element.getBoundingClientRect().width)}×${Math.round(element.getBoundingClientRect().height)}`)
  );

// UI-M: with the page scrolled to its end, no text sits under the FAB (the
// page leaves room for it and the navigation bar), and the FAB isn't stepping
// aside. Material 3: the FAB floats over content while scrolling; the end of
// the page is where the last content must be readable.
export const textUnderFab = async (page: Page) => {
  if (!(await page.getByTestId("fab").filter({ visible: true }).count())) return [];
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  // The FAB collapses as the page scrolls (200 ms); let it settle.
  await page.waitForTimeout(500);
  const found = await page.evaluate(() => {
    const fab = Array.from(document.querySelectorAll<HTMLElement>("[data-testid=fab]")).find((element) => element.getBoundingClientRect().width > 0);
    if (!fab) return [];
    if (fab.getAttribute("aria-hidden") === "true") return ["(the FAB is stepping aside at the end of the page)"];
    const box = fab.getBoundingClientRect();
    const hits: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const text = node.textContent?.trim();
      if (!text || node.parentElement?.closest("[data-testid=fab], nav, [data-testid=snackbar], .sr-only, dialog:not([open])")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const under = Array.from(range.getClientRects()).some((rect) => rect.width > 0 && rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top);
      if (under) hits.push(text.slice(0, 40));
    }
    return hits;
  });
  await page.evaluate(() => window.scrollTo(0, 0));
  return found;
};
