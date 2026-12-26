import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
// Decision 2.2: a speed check is three phone runs.
import { PHONE_RUNS } from "./limits";

// Page speed (11 December, Part B) against the running Docker stack:
//   PERF_LABEL=x npm run perf:phone      three phone runs (slow 3G), then
//                                        each screen's median held to its
//                                        limit (decision 2.2): writes
//                                        perf-results/x-1…3-phone.json,
//                                        x-medians-phone.json and
//                                        x-check-phone.json
//   PERF_RECHECK_OF=x PERF_LABEL=y npm run perf:phone
//                                        the one second check a failed
//                                        check may have (doc 10 §8.14)
//   PERF_LABEL=x npm run perf:pages -- --project=desktop
//                                        one desktop run: x-desktop.json
export const PERF = { outDir: path.resolve(__dirname, "../../perf-results"), label: process.env.PERF_LABEL || "now", recheckOf: process.env.PERF_RECHECK_OF || null };
// The file of one run: on the phone each of the three runs has its number.
export const runFile = (label: string, project: string, repeat: number, kind = "") =>
  path.join(PERF.outDir, `${label}${project === "phone" ? `-${repeat + 1}` : ""}${kind}-${project}.json`);

export const checkFile = (label: string) => path.join(PERF.outDir, `${label}-check-phone.json`);

export default defineConfig({
  testDir: ".",
  testMatch: /(pageSpeed|chatRead)\.spec\.ts/,
  workers: 1,
  retries: 0,
  timeout: 30 * 60_000,
  expect: { timeout: 90_000 },
  reporter: [["list"]],
  outputDir: path.resolve(__dirname, "../../test-results/perf"),
  use: { baseURL: WALKTHROUGH.appUrl, actionTimeout: 60_000, navigationTimeout: 120_000, ...devices["Desktop Chrome"] },
  projects: [
    { name: "phone", repeatEach: PHONE_RUNS, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
    // After the three phone runs: each screen's median against its limit.
    { name: "phone-median", testMatch: /medians\.spec\.ts/, dependencies: ["phone"] },
  ],
});
