import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, expect, it } from "vitest";
import { MAX_SHOT_PX, saveShot } from "../../e2e/shotFile";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "shots-"));
afterAll(() => fs.rmSync(dir, { recursive: true }));

const picture = (height: number) => sharp({ create: { width: 20, height, channels: 3, background: "white" } }).png().toBuffer();
const saved = async (height: number) => {
  const file = path.join(dir, `${height}.webp`);
  await saveShot(await picture(height), file);
  const { width, height: kept, format } = await sharp(file).metadata();
  return { width, height: kept, format };
};

it("a page as tall as WebP allows is saved whole", async () => {
  expect(await saved(MAX_SHOT_PX)).toEqual({ width: 20, height: MAX_SHOT_PX, format: "webp" });
});

// 28 December 2026: the list behind a figure, after a full walkthrough, was
// taller than that. The picture failed and took the 28 steps after it along.
it("a taller page keeps its top, in full size", async () => {
  expect(await saved(MAX_SHOT_PX + 5_000)).toEqual({ width: 20, height: MAX_SHOT_PX, format: "webp" });
});
