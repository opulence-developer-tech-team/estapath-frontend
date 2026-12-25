import fs from "node:fs";
import path from "node:path";
import { expect, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// "₦" drawn by the device's own font (doc 10 §8.12, 24 December 2026): a
// close-up of "₦79,000,000" at every weight and every text size money uses,
// with the app's own style sheet, plus what can be checked by code:
//   - which font drew "₦" (Chromium's own answer, CSS.getPlatformFontsForNode);
//   - that it is a real glyph (not the last-resort font or an empty box);
//   - the width of "₦" beside a digit's, and of the whole amount, per weight;
//   - layout shift on the six money screens after a first load.
// Whether it sits on the baseline and suits the digits' weight is judged by
// eye from the shots.
//
//   DESIGN_SET=naira DESIGN_SHOTS=after npm run design:shots

const WEIGHTS = [400, 500, 600, 700];
// The sizes used beside tabular-nums in src/ (text-c12 … text-c30).
const SIZES = [12, 14, 16, 18, 20, 24, 30];
const AMOUNT = "₦79,000,000";

const signIn = async (page: Page) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });
};

test("₦ close-up and checks", async ({ page }, testInfo) => {
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  const dir = path.join(DESIGN.outDir, project);
  fs.mkdirSync(dir, { recursive: true });
  await signIn(page);
  await page.goto("/dashboard");
  await page.evaluate(() => document.fonts.ready);

  // The sheet: one row per size, one column per weight, on top of the page
  // so the app's style sheet and fonts apply.
  await page.evaluate(
    ({ weights, sizes, amount }) => {
      // Styles through the CSSOM: the app's CSP refuses style attributes.
      const css = (element: HTMLElement, styles: Record<string, string>) => Object.entries(styles).forEach(([name, value]) => element.style.setProperty(name, value));
      const sheet = document.createElement("div");
      sheet.id = "naira-sheet";
      css(sheet, { position: "fixed", inset: "0", "z-index": "99999", background: "#fff", overflow: "auto", padding: "12px", color: "#0f172a" });
      for (const size of sizes) {
        const row = document.createElement("div");
        css(row, { display: "flex", "flex-wrap": "wrap", gap: "16px", "align-items": "baseline", "border-bottom": "1px solid #e2e8f0", padding: "6px 0" });
        const label = document.createElement("span");
        label.textContent = `${size}px`;
        css(label, { font: "12px monospace", color: "#64748b", width: "40px" });
        row.appendChild(label);
        for (const weight of weights) {
          const cell = document.createElement("span");
          cell.className = "tabular-nums";
          cell.dataset.cell = `${size}-${weight}`;
          css(cell, { display: "inline-block", "font-family": `var(--font-inter-${weight})`, "font-size": `var(--text-c${size})`, "line-height": `var(--text-c${size}--line-height)` });
          const sign = document.createElement("span");
          sign.dataset.part = "sign";
          sign.textContent = amount[0];
          const digit = document.createElement("span");
          digit.dataset.part = "digit";
          digit.textContent = amount[1];
          const rest = document.createElement("span");
          rest.textContent = amount.slice(2);
          cell.append(sign, digit, rest);
          row.appendChild(cell);
        }
        sheet.appendChild(row);
      }
      document.body.appendChild(sheet);
    },
    { weights: WEIGHTS, sizes: SIZES, amount: AMOUNT }
  );
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await saveShot(await page.locator("#naira-sheet").screenshot(), path.join(dir, "naira-closeup.webp"));

  // Which font Chromium used for "₦" and for the digit, per weight.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument", { depth: -1 });
  const fontsFor = async (selector: string) => {
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.map((font) => `${font.familyName}${font.postScriptName ? ` (${font.postScriptName})` : ""} ×${font.glyphCount}`);
  };
  const report: Record<string, unknown> = { project, amount: AMOUNT, fonts: {}, widths: {}, clipped: [], applied: [], layoutShift: {} };
  for (const weight of WEIGHTS) {
    (report.fonts as Record<string, unknown>)[weight] = {
      sign: await fontsFor(`[data-cell="16-${weight}"] [data-part="sign"]`),
      digit: await fontsFor(`[data-cell="16-${weight}"] [data-part="digit"]`),
    };
  }
  report.widths = await page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll<HTMLElement>("[data-cell]")).map((cell) => {
        const sign = cell.querySelector<HTMLElement>('[data-part="sign"]')!.getBoundingClientRect();
        const digit = cell.querySelector<HTMLElement>('[data-part="digit"]')!.getBoundingClientRect();
        return [cell.dataset.cell, { sign: Math.round(sign.width * 10) / 10, digit: Math.round(digit.width * 10) / 10, amount: Math.round(cell.getBoundingClientRect().width * 10) / 10, signHeight: Math.round(sign.height), digitHeight: Math.round(digit.height) }];
      })
    )
  );
  // An amount wrapped onto two lines (taller than one line) or cut off
  // (its text wider than its box). The cells may wrap (no nowrap), so a
  // "₦" wider than it should be would show here.
  report.clipped = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-cell]"))
      .filter((cell) => cell.getBoundingClientRect().height > parseFloat(getComputedStyle(cell).lineHeight) * 1.5 || cell.scrollWidth > cell.clientWidth + 1)
      .map((cell) => cell.dataset.cell)
  );
  // The styles really applied (the CSP refuses style attributes).
  report.applied = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-cell]")).map((cell) => `${cell.dataset.cell}: ${getComputedStyle(cell).fontSize} ${getComputedStyle(cell).fontFamily.split(",")[0]}`)
  );

  // Layout shift on a first load of each money screen (no cache).
  // A seeded buyer with a sale, only read.
  const get = async (url: string) => (await (await page.request.get(`${WALKTHROUGH.apiUrl}/api/v1${url}`)).json()).data;
  const { buyers } = await get("/buyers?stage=paying_instalments&limit=20");
  let buyerId = "";
  let saleId = "";
  for (const buyer of buyers as { id: string }[]) {
    const { sales } = await get(`/sales?buyerId=${buyer.id}`);
    if (sales.length) {
      buyerId = buyer.id;
      saleId = sales[0].id;
      break;
    }
  }
  expect(saleId, "a seeded sale").toBeTruthy();
  for (const screen of ["/dashboard", "/collections", "/buyers", "/payments", `/sales/${saleId}`, `/buyers/${buyerId}`]) {
    const fresh = await page.context().browser()!.newContext({ storageState: await page.context().storageState(), viewport: page.viewportSize()! });
    const tab = await fresh.newPage();
    await tab.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    await tab.goto(screen);
    await tab.waitForLoadState("networkidle");
    await tab.evaluate(() => document.fonts.ready);
    await tab.waitForTimeout(1_000);
    (report.layoutShift as Record<string, number>)[screen] = Math.round((await tab.evaluate(() => (window as unknown as { __cls: number }).__cls)) * 10_000) / 10_000;
    await fresh.close();
  }

  fs.writeFileSync(path.join(dir, "naira-checks.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.fonts), JSON.stringify(report.clipped), JSON.stringify(report.layoutShift));
  // A missing glyph: Chromium names no font, or only the last-resort one.
  for (const weight of WEIGHTS) {
    const { sign } = (report.fonts as Record<number, { sign: string[] }>)[weight];
    expect(sign.length, `a font drew ₦ at ${weight}`).toBeGreaterThan(0);
    expect(sign.join(" "), `₦ is not the last-resort box at ${weight}`).not.toMatch(/LastResort/i);
  }
  expect(report.clipped, "no amount clipped or wrapped").toEqual([]);
  expect(report.applied as string[]).toContain("30-700: 30px Inter-Bold");
});
