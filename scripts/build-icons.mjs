// Draws the favicon and app icons from src/app/icon.svg (the logo on its
// green tile) with Playwright's Chromium. Run after changing the logo:
//   node scripts/build-icons.mjs
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const svg = fs.readFileSync(path.join(root, "src/app/icon.svg"), "utf8");
// iOS rounds the corners itself, so its icon is a full square.
const square = svg.replace('rx="7"', 'rx="0"');

const browser = await chromium.launch();
const page = await browser.newPage();
const render = async (markup, size) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0">${markup.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
};

fs.writeFileSync(path.join(root, "public/assets/icons/icon-192.png"), await render(svg, 192));
fs.writeFileSync(path.join(root, "public/assets/icons/icon-512.png"), await render(svg, 512));
fs.writeFileSync(path.join(root, "src/app/apple-icon.png"), await render(square, 180));

// favicon.ico: 16, 32 and 48 px PNGs in one ICO file.
const sizes = [16, 32, 48];
const images = [];
for (const size of sizes) images.push(await render(svg, size));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i;
  header.writeUInt8(size, entry);
  header.writeUInt8(size, entry + 1);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(images[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += images[i].length;
});
fs.writeFileSync(path.join(root, "src/app/favicon.ico"), Buffer.concat([header, ...images]));

await browser.close();
console.log("Icons written.");
