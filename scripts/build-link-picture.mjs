// The picture of a shared link (doc 19 §E): the white logo and the tagline on
// the brand green, 1200 × 630. Run after the logo or the tagline changes:
//   node scripts/build-link-picture.mjs
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const data = (file, type) => `data:${type};base64,${fs.readFileSync(path.join(root, "public/assets", file)).toString("base64")}`;
const tagline = fs.readFileSync(path.join(root, "src/resources/shared.ts"), "utf8").match(/tagline: "([^"]+)"/)[1];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(`<style>
  @font-face { font-family: Inter; src: url(${data("fonts/Inter-latin.woff2", "font/woff2")}) format("woff2"); font-weight: 100 900 }
  body { margin: 0; height: 630px; box-sizing: border-box; padding: 0 90px; background: #1a5c48; color: #fff; display: flex; flex-direction: column; justify-content: center; gap: 44px; font: 600 54px/1.25 Inter; letter-spacing: -.02em }
  img { height: 92px; align-self: flex-start } p { margin: 0 }
</style><img src="${data("brand/estapath-logo-white.svg", "image/svg+xml")}"><p>${tagline}</p>`);
await page.evaluate(() => document.fonts.ready);
const file = path.join(root, "public/assets/brand/estapath-link.png");
await sharp(await page.screenshot()).png({ palette: true, quality: 90 }).toFile(file);
await browser.close();
console.log(`${path.relative(root, file)}: ${Math.round(fs.statSync(file).size / 1024)} KB`);
