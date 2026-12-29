import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../../src");
const files = (folder: string): string[] =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(path.join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [path.join(folder, entry.name)] : []));
// PageLink itself, its types, and the pages before signing in, which have no menu.
const ALLOWED = [/^components\/shared\/PageLink\.tsx$/, /^types\/shared\.d\.ts$/, /^components\/auth\//];

describe("links inside the app (doc 18 §B)", () => {
  it("use PageLink, so the menu's screens are fetched ahead first", () => {
    const own = files(SRC)
      .filter((file) => /from "next\/link"/.test(fs.readFileSync(file, "utf8")))
      .map((file) => path.relative(SRC, file))
      .filter((file) => !ALLOWED.some((allowed) => allowed.test(file)));
    expect(own).toEqual([]);
  });
});
