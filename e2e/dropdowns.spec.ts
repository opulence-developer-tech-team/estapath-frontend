import { expect, Page, test } from "@playwright/test";
import { SEEDED, greeting, signIn } from "./helpers";

// A4 (14 December 2026): every dropdown draws its own arrow. On a phone, a
// tablet and a desktop, the arrow has at least 12 px to its right, and the
// text stops before the arrow begins (it can never run under it).

const SIZES = [
  { name: "phone", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "desktop", width: 1440, height: 900 },
];
const SCREENS = ["/buyers/new", "/payments/new", "/settings/team", "/settings/organization"];

interface IMeasure {
  label: string;
  rightGap: number;
  textEnd: number;
  iconStart: number;
  native: string;
}

// Each visible select, its arrow (the svg after it) and where its text may go.
const measure = (page: Page) =>
  page.locator("select").evaluateAll((selects) =>
    selects
      .filter((select) => (select as HTMLElement).offsetParent !== null)
      .map((select): IMeasure => {
        const box = select.getBoundingClientRect();
        const style = getComputedStyle(select);
        const icon = select.parentElement?.querySelector("svg")?.getBoundingClientRect();
        return {
          label: select.getAttribute("aria-label") ?? select.id,
          rightGap: icon ? box.right - icon.right : -1,
          // The text's box ends where the right padding begins.
          textEnd: box.right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth),
          iconStart: icon ? icon.left : -1,
          native: style.appearance,
        };
      })
  );

for (const size of SIZES) {
  test(`dropdowns on a ${size.name}: the arrow has 12 px to its right and the text stops before it`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    await signIn(page, SEEDED.owner);
    await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
    for (const screen of SCREENS) {
      await page.goto(screen);
      await expect(page.locator("select").first()).toBeVisible();
      const found = await measure(page);
      expect(found.length, screen).toBeGreaterThan(0);
      for (const select of found) {
        const where = `${screen} ${select.label}`;
        expect(select.native, where).toBe("none");
        expect(select.rightGap, where).toBeGreaterThanOrEqual(12);
        expect(select.textEnd, where).toBeLessThanOrEqual(select.iconStart);
      }
    }
  });
}
