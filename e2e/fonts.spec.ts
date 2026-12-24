import { Browser, BrowserContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting } from "./helpers";

// "₦" is drawn by the device's own font, so a screen that shows amounts and
// no accented letters never downloads Inter's latin-ext file (doc 10 §8.12;
// 24 December 2026). A name with "ṣ" still needs that file, and gets it.

const LATIN_EXT = "Inter-latin-ext.woff2";

// A new browser with the same session and nothing cached, so every font the
// screen needs is requested again.
const freshContext = async (browser: Browser, from: BrowserContext) => browser.newContext({ storageState: await from.storageState(), viewport: { width: 390, height: 844 } });

// Opens `path` and returns the font files it requested once its fonts have
// loaded, and the characters on it that a latin-ext face covers apart from
// "₦" (read from the page's own @font-face rules).
const openAndListFonts = async (page: Page, path: string, heading: string | RegExp) => {
  const fonts: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fonts.push(new URL(request.url()).pathname.split("/").pop()!);
  });
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.locator("[data-testid=skeleton]").filter({ visible: true })).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1_000);
  const otherLatinExt = await page.evaluate(() => {
    // The ranges of every face that loads latin-ext, plus the whole of
    // U+20A0-20AB so "₦" is never counted as an accented letter here.
    const ranges: [number, number][] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      for (const rule of Array.from(sheet.cssRules)) {
        if (!(rule instanceof CSSFontFaceRule) || !rule.style.getPropertyValue("src").includes("latin-ext")) continue;
        for (const part of rule.style.getPropertyValue("unicode-range").split(",")) {
          const [from, to] = part.trim().replace(/^U\+/i, "").split("-");
          ranges.push([parseInt(from, 16), parseInt(to ?? from, 16)]);
        }
      }
    }
    return [...new Set(Array.from(document.body.innerText))].filter((char) => {
      const code = char.codePointAt(0)!;
      return code !== 0x20a6 && ranges.some(([from, to]) => code >= from && code <= to);
    });
  });
  return { fonts, otherLatinExt, text: await page.locator("body").innerText() };
};

test("a screen with ₦ amounts and no accented letters does not download Inter latin-ext", async ({ page, browser }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  // A seeded sale, only read: it shows amounts in ₦ and plain-letter names.
  const get = async (url: string) => (await (await page.request.get(`${E2E.apiUrl}/api/v1${url}`)).json()).data;
  const { buyers } = await get("/buyers?stage=paying_instalments&limit=20");
  let saleId: string | undefined;
  for (const buyer of buyers as { id: string }[]) {
    const { sales } = await get(`/sales?buyerId=${buyer.id}`);
    if (sales.length) {
      saleId = sales[0].id;
      break;
    }
  }
  expect(saleId, "a seeded sale").toBeTruthy();

  const context = await freshContext(browser, page.context());
  const fresh = await context.newPage();
  const { fonts, otherLatinExt, text } = await openAndListFonts(fresh, `/sales/${saleId}`, /./);
  expect(text, "the sale shows amounts in ₦").toContain("₦");
  expect(otherLatinExt, "no accented letters on the screen").toEqual([]);
  expect(fonts, "the latin font is used").toContain("Inter-latin.woff2");
  expect(fonts, "latin-ext is not downloaded for ₦").not.toContain(LATIN_EXT);
  await context.close();
});

test("a buyer whose name has ṣ still downloads Inter latin-ext", async ({ page, browser }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const name = `QA Aṣake Font ${Date.now()}`;
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const buyerPath = new URL(page.url()).pathname;

  const context = await freshContext(browser, page.context());
  const fresh = await context.newPage();
  const { fonts, otherLatinExt } = await openAndListFonts(fresh, buyerPath, name);
  expect(otherLatinExt, "the name's ṣ is on the screen").toContain("ṣ");
  expect(fonts, "latin-ext is downloaded for ṣ").toContain(LATIN_EXT);
  await context.close();
});
