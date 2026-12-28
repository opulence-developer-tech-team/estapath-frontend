import fs from "fs";
import path from "path";
import sharp from "sharp";

// Closing correction 2.4: committed screenshots and design shots are WebP
// (quality 80: text stays readable at a fraction of a PNG's size).
// Playwright writes PNG only, so the PNG is converted before it is saved.
export const SHOT_QUALITY = 80;
// The tallest picture the WebP format holds.
export const MAX_SHOT_PX = 16_383;

export const saveShot = async (png: Buffer, file: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const { width, height } = await sharp(png).metadata();
  // A very long page keeps its top, in full size, so its words stay readable.
  const shown = height > MAX_SHOT_PX ? sharp(png).extract({ left: 0, top: 0, width, height: MAX_SHOT_PX }) : sharp(png);
  await shown.webp({ quality: SHOT_QUALITY }).toFile(file);
};
