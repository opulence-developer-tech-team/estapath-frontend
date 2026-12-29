import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

// Doc 18 §A2, corrections 6 and 7: what no page may download. Read from the
// files this suite's own build made, so a new import anywhere fails here.
const BUILT = path.resolve(__dirname, "../.next/static");
// Words of tailwind-merge's own that no build can shorten.
const MERGE_WORDS = ["conflictingClassGroups", "mask-image-linear-from-pos", "border-spacing-x"];

const scripts = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) return scripts(file);
    return entry.name.endsWith(".js") ? [file] : [];
  });
const holding = (word: string) => scripts(BUILT).filter((file) => fs.readFileSync(file, "utf8").includes(word)).map((file) => path.relative(BUILT, file));

test("no built file holds tailwind-merge", () => {
  const own = fs.readFileSync(path.resolve(__dirname, "../node_modules/tailwind-merge/dist/bundle-mjs.mjs"), "utf8");
  for (const word of MERGE_WORDS) {
    // Still the package's own words: a check for words it dropped finds nothing, always.
    expect(own, word).toContain(word);
    expect(holding(word), word).toEqual([]);
  }
  // And the files read are really the app's.
  expect(holding("Buyers").length).toBeGreaterThan(0);
});

test("axios is gone", () => {
  const { dependencies, devDependencies } = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8"));
  expect(Object.keys({ ...dependencies, ...devDependencies })).not.toContain("axios");
  expect(holding("AxiosError")).toEqual([]);
});
