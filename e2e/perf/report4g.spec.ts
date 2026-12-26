import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { ContentRow, PHONE_RUNS, profileMedians } from "./limits";
import { outDirOf, PERF, PHONE_4G, runFile } from "./perf.config";

// Doc 10 §8.15: the medians of the three Fast 4G runs. Nothing here passes or
// fails a speed check. It slows the network only, not the processor, so a
// cheap phone is slower than this.
test("the medians of the three 4G runs, reported", () => {
  const runs: ContentRow[][] = Array.from({ length: PHONE_RUNS }, (_, repeat) => JSON.parse(fs.readFileSync(runFile(PERF.label, PHONE_4G, repeat), "utf8")));
  const medians = profileMedians(runs);
  for (const row of medians) console.log(`Fast 4G  ${row.screen.padEnd(24)} content ${row.contentMs ?? "never"} ms  usable ${row.usableMs ?? "-"} ms (medians of ${runs.length} runs)`);
  fs.writeFileSync(path.join(outDirOf(PHONE_4G), `${PERF.label}-medians-phone-4g.json`), JSON.stringify(medians, null, 2));
});
