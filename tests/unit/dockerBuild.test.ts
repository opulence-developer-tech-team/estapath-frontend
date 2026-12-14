import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The web image runs `next build`, which type-checks every .ts/.tsx file in
// the build context. A file there that imports from a folder .dockerignore
// leaves out (e2e/) breaks the image (14 December 2026: a unit test of the
// walkthrough report did, and the production stack could not be built).
const root = path.resolve(__dirname, "../..");
const ignored = fs
  .readFileSync(path.join(root, ".dockerignore"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#") && !line.startsWith("!"));
const isIgnored = (relative: string) => ignored.some((entry) => relative === entry || relative.startsWith(`${entry}/`));

const sources = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const relative = dir ? `${dir}/${entry.name}` : entry.name;
    if (isIgnored(relative) || entry.name === "node_modules" || entry.name.startsWith(".")) return [];
    if (entry.isDirectory()) return sources(relative);
    return /\.(ts|tsx|mts)$/.test(entry.name) ? [relative] : [];
  });

describe("the Docker build context", () => {
  it("has no file importing from a folder the image leaves out", () => {
    const broken = sources("").flatMap((file) => {
      const text = fs.readFileSync(path.join(root, file), "utf8");
      return [...text.matchAll(/from\s+["']([^"']+)["']/g)]
        .map((match) => match[1])
        .filter((spec) => spec.startsWith("."))
        .map((spec) => path.relative(root, path.resolve(path.dirname(path.join(root, file)), spec)))
        .filter((target) => isIgnored(target))
        .map((target) => `${file} → ${target}`);
    });
    expect(broken).toEqual([]);
  });
});
