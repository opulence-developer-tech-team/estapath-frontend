// The Estapath logo and every icon, generated from the owner's master:
//   src/assets/logo/estapath-logo-horizontal.svg
// Run after the master changes:
//   node scripts/build-icons.mjs
//
// 1. Cleans the master in place: removes the <metadata> (C2PA) block, sets
//    the colours exactly to the brand and crops the viewBox to the artwork.
//    The shapes are never redrawn. Running it again changes nothing.
// 2. Writes the logo files (public/assets/brand/): the horizontal logo, the
//    symbol alone (house, path and sun), an all-white version of both for
//    dark or green backgrounds, a one-colour dark version for receipts and
//    documents, and a PNG of the horizontal logo for emails.
// 3. Draws the icons from the symbol with Playwright's Chromium: favicon.ico
//    (16, 32, 48), icon.svg, apple-icon (180), PWA icons (192, 512, maskable
//    512) and a 640 × 640 square for social and WhatsApp profile pictures.
// 4. Writes src/constants/logo.ts with each file's path and size, for the app.
// docs/design/logo/README.md (estapath-backend) says which file to use where.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const MASTER = path.join(root, "src/assets/logo/estapath-logo-horizontal.svg");
const BRAND_DIR = path.join(root, "public/assets/brand");
const ICON_DIR = path.join(root, "public/assets/icons");

// The brand (docs/design/p3-ui/README.md): the master's colours → the tokens.
const GREEN = "#1a5c48";
const AMBER = "#f3a64b";
const TEXT = "#0f172a";
const WHITE = "#ffffff";
const COLOURS = { "#1d5645": GREEN, "#e49836": AMBER, "#141e2a": TEXT, [GREEN]: GREEN, [AMBER]: AMBER, [TEXT]: TEXT };
// The symbol is the green and amber shapes; the wordmark is the text colour.
const SYMBOL_FILLS = new Set([GREEN, AMBER]);

// ── 1. Clean the master ──────────────────────────────────────────────────
const source = fs.readFileSync(MASTER, "utf8").replace(/<metadata[\s\S]*?<\/metadata>/g, "");
const paths = [...source.matchAll(/<path\s+fill="([^"]+)"\s+d="([^"]+)"\s*\/>/g)].map(([, fill, d]) => {
  const colour = COLOURS[fill.toLowerCase()];
  if (!colour) throw new Error(`The master has a colour that isn't the brand's: ${fill}`);
  return { fill: colour, d };
});
if (paths.length === 0) throw new Error("No shapes found in the master.");

const browser = await chromium.launch();
const page = await browser.newPage();

// Each shape's bounding box, measured by the browser.
const viewBox = source.match(/viewBox="([^"]+)"/)[1];
await page.setContent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${paths.map((p) => `<path d="${p.d}"/>`).join("")}</svg>`);
const boxes = await page.evaluate(() => Array.from(document.querySelectorAll("path")).map((element) => { const box = element.getBBox(); return [box.x, box.y, box.x + box.width, box.y + box.height]; }));
const union = (list) => {
  const [x1, y1, x2, y2] = list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  // Outward to a hundredth, so nothing is clipped.
  const x = Math.floor(x1 * 100) / 100;
  const y = Math.floor(y1 * 100) / 100;
  return { x, y, width: Math.ceil((x2 - x) * 100) / 100, height: Math.ceil((y2 - y) * 100) / 100 };
};
const all = union(boxes);
const symbolPaths = paths.filter((p) => SYMBOL_FILLS.has(p.fill));
const symbol = union(boxes.filter((_, index) => SYMBOL_FILLS.has(paths[index].fill)));

const svgOf = (box, shapes, recolour = (fill) => fill, title = "Estapath") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" role="img" aria-label="${title}">` +
  shapes.map((p) => `<path fill="${recolour(p.fill)}" d="${p.d}"/>`).join("") +
  "</svg>\n";

const master = svgOf(all, paths);
fs.writeFileSync(MASTER, master);

// ── 2. The logo files ────────────────────────────────────────────────────
fs.mkdirSync(BRAND_DIR, { recursive: true });
const white = () => WHITE;
const dark = () => TEXT;
const files = {
  "estapath-logo.svg": svgOf(all, paths),
  "estapath-logo-white.svg": svgOf(all, paths, white),
  "estapath-logo-dark.svg": svgOf(all, paths, dark),
  "estapath-symbol.svg": svgOf(symbol, symbolPaths),
  "estapath-symbol-white.svg": svgOf(symbol, symbolPaths, white),
  "estapath-symbol-dark.svg": svgOf(symbol, symbolPaths, dark),
};
for (const [name, markup] of Object.entries(files)) fs.writeFileSync(path.join(BRAND_DIR, name), markup);

const inner = (box, shapes, recolour) => shapes.map((p) => `<path fill="${recolour ? recolour(p.fill) : p.fill}" d="${p.d}"/>`).join("");

// Renders markup at width × height (transparent outside what it draws).
const render = async (markup, width, height = width) => {
  await page.setViewportSize({ width, height });
  await page.setContent(`<html><body style="margin:0">${markup}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width, height } });
};

// Emails: many mail apps block SVG, so the horizontal logo as a PNG, drawn at
// twice the size it is shown (160 px wide) for sharp phone screens.
const EMAIL_WIDTH = 320;
const emailHeight = Math.round((EMAIL_WIDTH * all.height) / all.width);
fs.writeFileSync(
  path.join(BRAND_DIR, "estapath-logo-email.png"),
  await render(files["estapath-logo.svg"].replace("<svg ", `<svg width="${EMAIL_WIDTH}" height="${emailHeight}" `), EMAIL_WIDTH, emailHeight)
);

// ── 3. Icons from the symbol ────────────────────────────────────────────
// A square of `size` units with the symbol centred, taking `share` of the
// side. Tile: the brand green behind a white house and path and the amber
// sun, which reads at 16 px on light and dark browser tabs alike.
const onTile = (fill) => (fill === AMBER ? AMBER : WHITE);
const iconSvg = ({ share, radius = 0, background = GREEN, recolour = onTile }) => {
  const side = 100;
  const scale = (side * share) / Math.max(symbol.width, symbol.height);
  const x = (side - symbol.width * scale) / 2 - symbol.x * scale;
  const y = (side - symbol.height * scale) / 2 - symbol.y * scale;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}">` +
    (background ? `<rect width="${side}" height="${side}" rx="${radius}" fill="${background}"/>` : "") +
    `<g transform="translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${scale.toFixed(5)})">${inner(symbol, symbolPaths, recolour)}</g></svg>\n`
  );
};
const sized = (markup, size) => markup.replace("<svg ", `<svg width="${size}" height="${size}" `);

// Browser tab and app icon: a rounded tile (22 % corners), the symbol at 70 %.
const tile = iconSvg({ share: 0.7, radius: 22 });
fs.writeFileSync(path.join(root, "src/app/icon.svg"), tile);
// iOS rounds the corners itself: a full square.
fs.writeFileSync(path.join(root, "src/app/apple-icon.png"), await render(sized(iconSvg({ share: 0.66 }), 180), 180));
fs.mkdirSync(ICON_DIR, { recursive: true });
fs.writeFileSync(path.join(ICON_DIR, "icon-192.png"), await render(sized(tile, 192), 192));
fs.writeFileSync(path.join(ICON_DIR, "icon-512.png"), await render(sized(tile, 512), 512));
// Maskable: a full-bleed square; the launcher may cut it to a circle, so the
// symbol stays inside the middle 80 % (it takes 56 %).
fs.writeFileSync(path.join(ICON_DIR, "icon-maskable-512.png"), await render(sized(iconSvg({ share: 0.56 }), 512), 512));
// Social and WhatsApp profile pictures (shown as circles): the symbol in its
// own colours on white, inside the circle.
fs.writeFileSync(
  path.join(BRAND_DIR, "estapath-social-640.png"),
  await render(sized(iconSvg({ share: 0.62, background: WHITE, recolour: (fill) => fill }), 640), 640)
);

// favicon.ico: 16, 32 and 48 px PNGs in one ICO file. At 16 px the symbol
// takes more of the tile so the house still reads.
const sizes = [16, 32, 48];
const images = [];
for (const size of sizes) images.push(await render(sized(iconSvg({ share: size === 16 ? 0.82 : 0.74, radius: 22 }), size), size));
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

// ── 4. Sizes for the app ─────────────────────────────────────────────────
const ratio = (box) => Math.round((box.width / box.height) * 10000) / 10000;
fs.writeFileSync(
  path.join(root, "src/constants/logo.ts"),
  `// Generated by scripts/build-icons.mjs from the master logo; don't edit.
// Width ÷ height of each drawing, so an image is given its exact size.
export const LOGO = {
  horizontal: { src: "/assets/brand/estapath-logo.svg", white: "/assets/brand/estapath-logo-white.svg", ratio: ${ratio(all)} },
  symbol: { src: "/assets/brand/estapath-symbol.svg", white: "/assets/brand/estapath-symbol-white.svg", ratio: ${ratio(symbol)} },
} as const;
`
);

await browser.close();
console.log(`Logo cleaned (viewBox ${all.x} ${all.y} ${all.width} ${all.height}; symbol ${symbol.width} × ${symbol.height}); logo files and icons written.`);
