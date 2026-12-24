import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// "₦" (U+20A6) is left to the device's own font: no @font-face may cover it,
// or a screen showing amounts downloads Inter's 58 KB latin-ext file in the
// middle of the scripts (doc 10 §8.12, 24 December 2026). The accented
// letters of names (ṣ U+1E63 and the rest) still use Inter.
const css = fs.readFileSync(path.resolve(__dirname, "../../src/app/globals.css"), "utf8");

interface Face {
  family: string;
  src: string;
  ranges: [number, number][];
}

const faces: Face[] = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => {
  const field = (name: string) => body.match(new RegExp(`${name}\\s*:\\s*([^;]+);`))?.[1].trim() ?? "";
  const range = field("unicode-range");
  return {
    family: field("font-family").replace(/"/g, ""),
    src: field("src"),
    // No unicode-range means every character.
    ranges: range
      ? range.split(",").map((part) => {
          const [from, to] = part.trim().replace(/^U\+/i, "").split("-");
          return [parseInt(from, 16), parseInt(to ?? from, 16)] as [number, number];
        })
      : [[0, 0x10ffff]],
  };
});
const covers = (face: Face, code: number) => face.ranges.some(([from, to]) => code >= from && code <= to);

describe("font faces", () => {
  it("has the Inter faces to check", () => {
    expect(faces.filter((face) => face.src.includes("Inter-latin-ext")).map((face) => face.family).sort()).toEqual(["Inter-Bold", "Inter-Medium", "Inter-Regular", "Inter-SemiBold"]);
  });

  it("no face covers ₦ (U+20A6), so the system font draws it", () => {
    expect(faces.filter((face) => covers(face, 0x20a6)).map((face) => `${face.family} ${face.src}`)).toEqual([]);
  });

  it("every weight's latin-ext face still covers ṣ (U+1E63) and the other currency signs", () => {
    for (const face of faces.filter((candidate) => candidate.src.includes("Inter-latin-ext"))) {
      expect(covers(face, 0x1e63), `${face.family} ṣ`).toBe(true);
      for (const code of [0x20a0, 0x20a5, 0x20a7, 0x20ab]) expect(covers(face, code), `${face.family} U+${code.toString(16)}`).toBe(true);
    }
  });
});
