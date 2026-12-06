import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// The new logo, checked by eye (UI-M Part D):
// - the favicon's 16 and 32 px images, enlarged pixel for pixel and at their
//   real size on a light and a dark browser tab;
// - the logo and the symbol on white, on the slate page and on brand green.
// Drawn from the generated files (scripts/build-icons.mjs); no app needed.
//   DESIGN_SET=logo npx playwright test -c e2e/design/design.config.ts --project=desktop

const root = path.resolve(__dirname, "../..");
const outDir = path.join(WALKTHROUGH.backendPath, "docs/design/logo/shots");
const dataUrl = (file: string, type: string) => `data:${type};base64,${fs.readFileSync(path.join(root, file)).toString("base64")}`;
const svg = (name: string) => dataUrl(`public/assets/brand/${name}`, "image/svg+xml");

// The PNG images inside favicon.ico, by size.
const faviconImages = () => {
  const ico = fs.readFileSync(path.join(root, "src/app/favicon.ico"));
  const images: Record<number, string> = {};
  for (let i = 0; i < ico.readUInt16LE(4); i += 1) {
    const entry = 6 + 16 * i;
    const size = ico.readUInt8(entry) || 256;
    const length = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    images[size] = `data:image/png;base64,${ico.subarray(offset, offset + length).toString("base64")}`;
  }
  return images;
};

const PAGE = `<style>
  body { margin: 0; padding: 32px; font: 14px/20px system-ui, sans-serif; color: #334155; background: #ffffff; }
  h2 { margin: 0 0 12px; font-size: 16px; color: #0f172a; }
  .row { display: flex; gap: 32px; align-items: flex-end; margin-bottom: 32px; }
  .pixel { image-rendering: pixelated; border: 1px solid #e2e8f0; }
  .tab { display: inline-flex; gap: 8px; align-items: center; padding: 8px 12px; border-radius: 8px 8px 0 0; }
  .swatch { padding: 32px 40px; border-radius: 12px; display: flex; gap: 40px; align-items: center; }
</style>`;

test("logo shots", async ({ page }) => {
  fs.mkdirSync(outDir, { recursive: true });
  const icons = faviconImages();
  expect(Object.keys(icons).map(Number).sort((a, b) => a - b)).toEqual([16, 32, 48]);

  await page.setViewportSize({ width: 900, height: 420 });
  await page.setContent(`${PAGE}
    <h2>Favicon at 16 px: enlarged 8× (each square is one pixel), and real size</h2>
    <div class="row">
      <img class="pixel" src="${icons[16]}" width="128" height="128" alt="">
      <div class="tab" style="background:#f1f5f9;color:#0f172a"><img src="${icons[16]}" width="16" height="16" alt="">Estapath</div>
      <div class="tab" style="background:#202124;color:#e8eaed"><img src="${icons[16]}" width="16" height="16" alt="">Estapath</div>
    </div>
    <h2>Favicon at 32 px: enlarged 4×, and real size</h2>
    <div class="row">
      <img class="pixel" src="${icons[32]}" width="128" height="128" alt="">
      <img src="${icons[32]}" width="32" height="32" alt="">
    </div>`);
  await page.screenshot({ path: path.join(outDir, "favicon-16-32.png"), fullPage: true });

  await page.setViewportSize({ width: 900, height: 600 });
  await page.setContent(`${PAGE}
    <h2>On white (#ffffff)</h2>
    <div class="swatch" style="background:#ffffff;border:1px solid #e2e8f0"><img src="${svg("estapath-logo.svg")}" height="56" alt=""><img src="${svg("estapath-symbol.svg")}" height="56" alt=""></div>
    <h2 style="margin-top:24px">On the slate page (#f8fafc)</h2>
    <div class="swatch" style="background:#f8fafc;border:1px solid #e2e8f0"><img src="${svg("estapath-logo.svg")}" height="56" alt=""><img src="${svg("estapath-symbol.svg")}" height="56" alt=""></div>
    <h2 style="margin-top:24px">On brand green (#1a5c48): the white version</h2>
    <div class="swatch" style="background:#1a5c48"><img src="${svg("estapath-logo-white.svg")}" height="56" alt=""><img src="${svg("estapath-symbol-white.svg")}" height="56" alt=""></div>`);
  await page.screenshot({ path: path.join(outDir, "logo-backgrounds.png"), fullPage: true });

  await page.setViewportSize({ width: 900, height: 300 });
  await page.setContent(`${PAGE}
    <h2>One colour (receipts and documents) and the app icons</h2>
    <div class="row">
      <img src="${svg("estapath-logo-dark.svg")}" height="48" alt="">
      <img src="${dataUrl("public/assets/icons/icon-192.png", "image/png")}" width="96" height="96" alt="">
      <img src="${dataUrl("public/assets/icons/icon-maskable-512.png", "image/png")}" width="96" height="96" style="border-radius:50%" alt="">
      <img src="${dataUrl("public/assets/brand/estapath-social-640.png", "image/png")}" width="96" height="96" style="border-radius:50%;border:1px solid #e2e8f0" alt="">
    </div>`);
  await page.screenshot({ path: path.join(outDir, "logo-mono-and-icons.png"), fullPage: true });
});
