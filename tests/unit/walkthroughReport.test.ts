import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { writePhaseReport } from "../../e2e/walkthrough/phaseReport";
import { reportedPasses } from "../../e2e/walkthrough/runKind.mjs";
import { StepRecord, StepStatus } from "../../e2e/walkthrough/types";

// The phase reports' "Generated … on" stamp must say when the phase's results
// were written. The phase 2 report kept a 13:26 UTC stamp after a later pass
// (16:25–17:29 UTC) gave the same results, because an unchanged table was not rewritten.
const record = (project: string): StepRecord => ({
  phase: 2,
  project,
  scenario: "7",
  scenarioTitle: "Add a buyer",
  ref: "7.1",
  step: "Open buyers",
  expected: "The list shows",
  actual: "The list shows",
  status: StepStatus.Pass,
  seconds: 1.2,
});

let dir: string;
let options: { production: boolean; projects: string[]; resultsDir: string; qaDir: string };
const report = () => fs.readFileSync(path.join(options.qaDir, "phase-2-walkthrough.md"), "utf8");
// Each pass's own time, in the order printed.
const stamps = () => [...report().matchAll(/on (\d{4}-\d\d-\d\d \d\d:\d\d) UTC/g)].map((match) => match[1]);

const writeResults = (project: string, at: string) => {
  const file = path.join(options.resultsDir, `${project}-phase-2.json`);
  fs.writeFileSync(file, JSON.stringify([record(project)]));
  fs.utimesSync(file, new Date(at), new Date(at));
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "walkthrough-report-"));
  options = { production: false, projects: ["phone", "desktop"], resultsDir: path.join(dir, "results"), qaDir: path.join(dir, "qa") };
  fs.mkdirSync(options.resultsDir);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("writePhaseReport", () => {
  // The newest results' time stood over every pass: a pass of 27 December read
  // as one of 29 December.
  it("stamps each pass with the time its own results were written", () => {
    writeResults("phone", "2026-12-14T16:41:13Z");
    writeResults("desktop", "2026-12-14T17:23:02Z");
    writePhaseReport(2, options);
    expect(stamps()).toEqual(["2026-12-14 16:41", "2026-12-14 17:23"]);
  });

  it("moves the stamp when a later pass gives the same results", () => {
    writeResults("phone", "2026-12-14T13:20:00Z");
    writeResults("desktop", "2026-12-14T13:26:00Z");
    writePhaseReport(2, options);
    writeResults("phone", "2026-12-14T16:41:13Z");
    writeResults("desktop", "2026-12-14T17:23:02Z");
    writePhaseReport(2, options);
    expect(stamps()).toEqual(["2026-12-14 16:41", "2026-12-14 17:23"]);
  });

  // 29 December 2026: the development phone pass was dropped on 27 December,
  // and its old results were still printed.
  it("prints only the passes in the current set, however old results lie beside them", () => {
    expect([reportedPasses(false), reportedPasses(true)]).toEqual([["desktop"], ["phone-production", "desktop-production"]]);
    writeResults("phone", "2026-12-27T07:33:00Z");
    writeResults("desktop", "2026-12-29T02:15:00Z");
    writePhaseReport(2, { ...options, projects: reportedPasses(false) });
    expect(stamps()).toEqual(["2026-12-29 02:15"]);
    expect(report()).not.toContain("### Phone");
  });

  it("leaves the file untouched when no new results were written", () => {
    writeResults("phone", "2026-12-14T16:41:13Z");
    writeResults("desktop", "2026-12-14T17:23:02Z");
    writePhaseReport(2, options);
    const file = path.join(options.qaDir, "phase-2-walkthrough.md");
    const before = fs.readFileSync(file, "utf8");
    writePhaseReport(2, options);
    expect(fs.readFileSync(file, "utf8")).toBe(before);
  });
});
