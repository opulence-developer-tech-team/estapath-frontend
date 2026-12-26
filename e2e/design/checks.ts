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
  // At the very end of the page, and staying there. A mouse wheel's smooth
  // scroll still running can carry the page back up after a jump (seen at
  // 378 of 5,720 px late in a slow-3G run), and then a row mid-list is under
  // the FAB. So: hold the end for 600 ms, and measure again if it moved.
  let found: string[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    await page
      .waitForFunction(
        () => {
          const w = window as unknown as { __atEnd?: number };
          const end = document.documentElement.scrollHeight - window.innerHeight;
          if (Math.abs(window.scrollY - end) > 1) {
            window.scrollTo({ top: end, behavior: "instant" });
            w.__atEnd = 0;
            return false;
          }
          w.__atEnd = (w.__atEnd ?? 0) + 1;
          return w.__atEnd >= 4;
        },
        undefined,
        { timeout: 15_000, polling: 200 }
      )
      .catch(() => undefined);
    // The FAB collapses as the page scrolls, or steps aside: wait until it
    // says so, then let the 200 ms transition end.
    await page
      .waitForFunction(
        () => {
          const fab = Array.from(document.querySelectorAll<HTMLElement>("[data-testid=fab]")).find((element) => element.getBoundingClientRect().width > 0);
          return !fab || fab.getAttribute("data-collapsed") === "true" || fab.getAttribute("aria-hidden") === "true";
        },
        undefined,
        { timeout: 10_000 }
      )
      .catch(() => undefined);
    await page.waitForTimeout(400);
    const measured = await page.evaluate(() => {
      const atEnd = Math.abs(window.scrollY - (document.documentElement.scrollHeight - window.innerHeight)) <= 1;
      const fab = Array.from(document.querySelectorAll<HTMLElement>("[data-testid=fab]")).find((element) => element.getBoundingClientRect().width > 0);
      if (!fab) return { atEnd, hits: [] as string[] };
      if (fab.getAttribute("aria-hidden") === "true") return { atEnd, hits: ["(the FAB is stepping aside at the end of the page)"] };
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
      return { atEnd, hits };
    });
    found = measured.atEnd ? measured.hits : [...measured.hits, "(the page did not stay at its end)"];
    if (measured.atEnd) break;
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  // Back at the top the FAB extends again (200 ms); let it finish so the next
  // check (axe's contrast) doesn't see its label half faded in.
  await page.waitForTimeout(500);
  return found;
};

// UI-M B4: every visible text, number, email, phone, URL and search field
// (and every text area) shows an "e.g." example, keeps a visible label, and
// draws the example at 4.5:1 or more against the field. Password, date and
// read-only fields are left alone.
export const fieldPlaceholders = (page: Page) =>
  page.evaluate(() => {
    const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (color: string) => {
      const [r, g, b] = channels(color).map((value) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
      return (x + 0.05) / (y + 0.05);
    };
    const fields = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")).filter((field) => {
      if (field.closest("dialog:not([open])") || field.readOnly || field.disabled) return false;
      const box = field.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      return field instanceof HTMLTextAreaElement || ["text", "number", "email", "tel", "url", "search"].includes(field.type);
    });
    return fields.flatMap((field) => {
      const name = field.labels?.[0]?.textContent?.trim() || field.getAttribute("aria-label") || field.name;
      const problems: string[] = [];
      if (!field.placeholder.startsWith("e.g. ")) problems.push("no e.g. placeholder");
      // Visible: the label has a size and some of its text is not screen-reader only.
      const label = field.labels?.[0];
      const shown = label && !label.closest(".sr-only") && label.getBoundingClientRect().width > 1
        ? Array.from(label.childNodes).some((node) => (node instanceof HTMLElement ? !node.classList.contains("sr-only") && Boolean(node.textContent?.trim()) : Boolean(node.textContent?.trim())))
        : false;
      // A search field may be named by its icon and a hidden label (M3 search bar).
      if (!shown && field.type !== "search") problems.push("no visible label");
      const placeholderColor = getComputedStyle(field, "::placeholder").color;
      const background = getComputedStyle(field).backgroundColor;
      if (field.placeholder && ratio(placeholderColor, background) < 4.5) problems.push(`placeholder contrast ${ratio(placeholderColor, background).toFixed(2)}:1`);
      // The example must read as written: not "E.G. TK-01", not "e . g .  1 2 3".
      const placeholderStyle = getComputedStyle(field, "::placeholder");
      if (placeholderStyle.textTransform !== "none") problems.push(`placeholder text-transform ${placeholderStyle.textTransform}`);
      if (parseFloat(placeholderStyle.letterSpacing) > 1) problems.push(`placeholder letter-spacing ${placeholderStyle.letterSpacing}`);
      return problems.map((problem) => `${name}: ${problem}`);
    });
  });

// Money and sizes are never cut short: a name may end in "…", "₦15,000,"
// may not. Every visible element whose text holds an amount or an area and
// is wider than its box is reported.
export const clippedFigures = (page: Page) =>
  page.evaluate(() => {
    const figure = /[₦$€£]\s?\d|\d\s?(m²|sqm|ha)\b/;
    return Array.from(document.querySelectorAll<HTMLElement>("body *"))
      .filter((element) => {
        if (!figure.test(element.textContent ?? "") || element.closest("dialog:not([open]), [hidden], [aria-hidden=true]")) return false;
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return false;
        const style = getComputedStyle(element);
        const clips = style.overflowX !== "visible" || style.textOverflow === "ellipsis";
        return clips && element.scrollWidth > element.clientWidth + 1 && !["auto", "scroll"].includes(style.overflowX);
      })
      .map((element) => (element.textContent ?? "").trim().slice(0, 80));
  });

// A dropdown shows its chosen words whole. The browser cuts them without a
// trace (no scrollWidth, no "…"), so the words are measured against the room
// between the paddings. Every option is measured, not only the chosen one.
export const clippedChoices = (page: Page) =>
  page.evaluate(() => {
    const pen = document.createElement("canvas").getContext("2d")!;
    return Array.from(document.querySelectorAll<HTMLSelectElement>("select")).flatMap((select) => {
      if (select.getClientRects().length === 0) return [];
      const style = getComputedStyle(select);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const room = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return Array.from(select.options)
        .map((option) => ({ words: option.label, width: pen.measureText(option.label).width }))
        .filter(({ width }) => width > room + 1)
        .map(({ words, width }) => `${words}: ${Math.round(width)} px in ${Math.round(room)} px`);
    });
  });
