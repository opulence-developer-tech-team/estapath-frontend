import { describe, expect, it } from "vitest";
import { isFullRun, phasesIn, screenshotsDir, staleResults } from "../../e2e/walkthrough/runKind.mjs";

// Doc 10 §8 testing rules: a partial walkthrough run (one scenario, a grep)
// must not overwrite a full pass's results, and a full run leaves no stale
// results from an earlier run.
describe("walkthrough run kind", () => {
  it("is a full run with no arguments, or only a project", () => {
    expect(isFullRun([])).toBe(true);
    expect(isFullRun(["--project=phone"])).toBe(true);
    expect(isFullRun(["--project", "desktop-production"])).toBe(true);
  });

  it("is partial with a grep, a file, a line or anything else", () => {
    expect(isFullRun(["-g", "69"])).toBe(false);
    expect(isFullRun(["--grep=Dashboard"])).toBe(false);
    expect(isFullRun(["--project=phone", "--grep-invert", "x"])).toBe(false);
    expect(isFullRun(["phase-5.spec.ts:1200"])).toBe(false);
  });

  it("finds the earlier results of the projects this run covers, and nothing else", () => {
    const names = ["phone-phase-1.json", "phone-phase-5.json", "desktop-phase-5.json", "phone-production-phase-5.json", "partial", "notes.txt"];
    expect(staleResults(names, ["phone", "desktop"], ["--project=phone"])).toEqual(["phone-phase-1.json", "phone-phase-5.json"]);
    expect(staleResults(names, ["phone", "desktop"], [])).toEqual(["phone-phase-1.json", "phone-phase-5.json", "desktop-phase-5.json"]);
    expect(staleResults(names, ["phone-production", "desktop-production"], [])).toEqual(["phone-production-phase-5.json"]);
  });

  it("runs a lettered phase after its number, and clears its old results too", () => {
    expect(phasesIn(["phase-8.spec.ts", "phase-7b.spec.ts", "phase-10.spec.ts", "phase-7.spec.ts", "support.ts"])).toEqual(["7", "7b", "8", "10"]);
    expect(staleResults(["phone-phase-7.json", "phone-phase-7b.json"], ["phone"], [])).toEqual(["phone-phase-7.json", "phone-phase-7b.json"]);
  });

  // 24 December: the Atlas check, a partial run, replaced the production
  // phone pass's screenshots in docs/qa.
  it("keeps a partial run's screenshots out of docs/qa", () => {
    expect(screenshotsDir(true, "/b/docs/qa", "/f/walkthrough-results")).toBe("/b/docs/qa/screenshots");
    expect(screenshotsDir(false, "/b/docs/qa", "/f/walkthrough-results")).toBe("/f/walkthrough-results/partial/screenshots");
  });
});
