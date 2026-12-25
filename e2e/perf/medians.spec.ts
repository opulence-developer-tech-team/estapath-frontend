import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { FIRST_VISIT, medianOverLimit, PHONE_RUNS, usableMedians, USABLE_LIMIT_MS, UsableRow } from "./limits";
import { PERF, runFile } from "./perf.config";

// Decision 2.2 (final fixes, 25 December 2026): after the three phone runs,
// each screen's median "usable" time on a first visit is held to its limit.
// Every run is printed; the medians are written to <label>-medians-phone.json.
test("the median of the three phone runs is within each limit", () => {
  const runs: UsableRow[][] = Array.from({ length: PHONE_RUNS }, (_, repeat) => JSON.parse(fs.readFileSync(runFile(PERF.label, "phone", repeat), "utf8")));
  const medians = usableMedians(runs);
  for (const screen of Object.keys(USABLE_LIMIT_MS)) {
    const times = runs.map((rows) => rows.find((row) => row.visit === FIRST_VISIT && row.screen === screen)?.usableMs ?? "never");
    console.log(`${screen.padEnd(14)} runs ${times.join(" · ")} ms  median ${medians[screen] ?? "never"} ms  limit ${USABLE_LIMIT_MS[screen]} ms`);
  }
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-medians-phone.json`), JSON.stringify(medians, null, 2));
  expect(medianOverLimit(runs), "each screen's median usable time within its limit (a limit against getting worse, not the goal)").toEqual([]);
});
