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
//   PERF_LABEL=x npm run perf:4g         three phone runs on "Fast 4G" and
//                                        their medians, a report only (doc
//                                        10 §8.15): perf-results/4g/, never
//                                        read by a slow-3G check
//   PERF_LABEL=x npm run perf:pages -- --project=daily-api
//                                        GET /daily-list with 500 buyers,
//                                        from the request log (doc 15 §12)
export const PERF = { outDir: path.resolve(__dirname, "../../perf-results"), label: process.env.PERF_LABEL || "now", recheckOf: process.env.PERF_RECHECK_OF || null };
export const PHONE_4G = "phone-4g";
// The 4G profile keeps its files in a folder of its own.
export const outDirOf = (project: string) => (project === PHONE_4G ? path.join(PERF.outDir, "4g") : PERF.outDir);
// The file of one run: on the phone each of the three runs has its number.
export const runFile = (label: string, project: string, repeat: number, kind = "") =>
  path.join(outDirOf(project), `${label}${project === "desktop" ? "" : `-${repeat + 1}`}${kind}-${project}.json`);

export const checkFile = (label: string) => path.join(PERF.outDir, `${label}-check-phone.json`);

export default defineConfig({
  testDir: ".",
  globalSetup: path.resolve(__dirname, "keepAwake.ts"),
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
    // The same phone on Chrome's "Fast 4G" preset; the page speeds only.
    { name: PHONE_4G, testMatch: /pageSpeed\.spec\.ts/, repeatEach: PHONE_RUNS, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "phone-4g-report", testMatch: /report4g\.spec\.ts/, dependencies: [PHONE_4G] },
    // Doc 15 §12: the daily list's own time, from the API's request log.
    { name: "daily-api", testMatch: /dailyApi\.spec\.ts/ },
    // Doc 17 §C3: receipts, statements and group days, the same way.
    { name: "papers-api", testMatch: /papersApi\.spec\.ts/ },
    // Doc 18 §D: ten statement files at once.
    { name: "papers-at-once", testMatch: /papersAtOnce\.spec\.ts/ },
    // Doc 18 §F, correction 9: photos and the largest files through the API.
    { name: "files-at-once", testMatch: /filesAtOnce\.spec\.ts/ },
    // Doc 18 §D, correction 10: the drawing thread in the built image.
    { name: "papers-thread", testMatch: /papersThread\.spec\.ts/ },
    // Doc 18 §A3, correction 8: what the proxy must keep.
    { name: "proxy", testMatch: /proxy\.spec\.ts/ },
    // Doc 17 §C3: how long until the file can be shared, on slow 3G.
    { name: "phone-papers", testMatch: /papersReady\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    // Doc 17 §C3: the size of each screen's first-visit JavaScript.
    { name: "js-size", testMatch: /jsSize\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    // Doc 18 §A: where the time of a visit goes, request by request.
    { name: "phone-time-split", testMatch: /timeSplit\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    // The same in a desktop window, on this computer's own network.
    { name: "desktop-time-split", testMatch: /timeSplit\.spec\.ts/, use: { viewport: { width: 1280, height: 800 } } },
    // The same on "Fast 4G": the page's own clock beside perf:4g's figures.
    { name: "phone-4g-time-split", testMatch: /timeSplit\.spec\.ts/, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    // Doc 10 §8.14: what is kept of a slow first visit.
    { name: "kept-visit", testMatch: /keptVisit\.spec\.ts/ },
    // Doc 19 §G3: sign in and sign up, as a stranger opens them.
    { name: "phone-signed-out", testMatch: /signIn\.spec\.ts/, repeatEach: PHONE_RUNS, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop-signed-out", testMatch: /signIn\.spec\.ts/, use: { viewport: { width: 1280, height: 800 } } },
    // Doc 19 §G3: the setup, the checklist and the page that finishes with Google.
    { name: "phone-first-hour", testMatch: /firstHour\.spec\.ts/, repeatEach: PHONE_RUNS, use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop-first-hour", testMatch: /firstHour\.spec\.ts/, use: { viewport: { width: 1280, height: 800 } } },
    // After the three phone runs: each screen's median against its limit.
    { name: "phone-median", testMatch: /medians\.spec\.ts/, dependencies: ["phone"] },
  ],
});
