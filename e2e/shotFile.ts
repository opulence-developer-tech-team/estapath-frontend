import fs from "fs";
import path from "path";
import sharp from "sharp";

// Closing correction 2.4: committed screenshots and design shots are WebP
// (quality 80: text stays readable at a fraction of a PNG's size).
// Playwright writes PNG only, so the PNG is converted before it is saved.
export const SHOT_QUALITY = 80;

export const saveShot = async (png: Buffer, file: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(png).webp({ quality: SHOT_QUALITY }).toFile(file);
};
