import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { ContentRow, contentMisses, FIRST_VISIT, medianOverLimit, PHONE_RUNS, recheckRefused, revisits, SpeedCheck, usableMedians, USABLE_LIMIT_MS, verdict } from "./limits";
import { checkFile, PERF, runFile } from "./perf.config";

const readCheck = (label: string): SpeedCheck => JSON.parse(fs.readFileSync(checkFile(label), "utf8"));

// Decision 2.2 (final fixes, 25 December 2026): after the three phone runs,
// each screen's median "usable" time on a first visit is held to its limit.
// Every run is printed; the medians are written to <label>-medians-phone.json.
// 26 December 2026 (doc 10 §8.14): it runs even when a run missed the
// content limit, so a failed check is reported in full too; return visits
// and in-app taps are reported as medians; and the check's result is written
// to <label>-check-phone.json, which a second check is compared with.
test("the median of the three phone runs is within each limit", () => {
  const first = PERF.recheckOf ? readCheck(PERF.recheckOf) : undefined;
  if (first) expect(recheckRefused(first), "a failed check is run again once only").toBeNull();
  const files = Array.from({ length: PHONE_RUNS }, (_, repeat) => runFile(PERF.label, "phone", repeat));
  const runs: ContentRow[][] = files.filter((file) => fs.existsSync(file)).map((file) => JSON.parse(fs.readFileSync(file, "utf8")));
  const medians = usableMedians(runs);
  for (const screen of Object.keys(USABLE_LIMIT_MS)) {
    const times = runs.map((rows) => rows.find((row) => row.visit === FIRST_VISIT && row.screen === screen)?.usableMs ?? "never");
    console.log(`${screen.padEnd(24)} runs ${times.join(" · ")} ms  median ${medians[screen] ?? "never"} ms  limit ${USABLE_LIMIT_MS[screen]} ms`);
  }
  // Reported, never passed or failed.
  const again = revisits(runs);
  for (const row of again) {
    const frames = runs.flatMap((rows) => rows.filter((one) => one.visit === row.visit && one.screen === row.screen).map((one) => one.shownMs ?? Infinity)).sort((a, b) => a - b);
    console.log(`${row.visit.padEnd(8)} ${row.screen.padEnd(40)} runs ${row.runs.join(" · ")} ms  median ${row.medianMs} ms (the frame itself ${frames[Math.floor(frames.length / 2)] ?? "-"} ms)${row.needsCause ? "  SLOW: name the cause, or say it isn't known" : ""}`);
  }
  const misses = contentMisses(runs);
  const over = medianOverLimit(runs);
  const check: SpeedCheck = { label: PERF.label, recheckOf: PERF.recheckOf, contentMisses: misses, mediansOver: over, passed: misses.length === 0 && over.length === 0 };
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-medians-phone.json`), JSON.stringify(medians, null, 2));
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-revisits-phone.json`), JSON.stringify(again, null, 2));
  fs.writeFileSync(checkFile(PERF.label), JSON.stringify(check, null, 2));
  console.log(verdict(check, first));
  expect(over, "each screen's median usable time within its limit (a limit against getting worse, not the goal)").toEqual([]);
  expect(misses, "content within its limit on every run").toEqual([]);
});
