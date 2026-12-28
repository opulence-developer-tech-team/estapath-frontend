import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { screenshotsDir } from "./runKind.mjs";

// The phase walkthroughs: a real user's run through everything built so far,
// against the Docker stack (`docker compose up` in estapath-backend) and its
// test database. Not part of `npm run test:e2e`.
//
//   npm run walkthrough
//
// Results: estapath-backend/docs/qa/phase-<N>-walkthrough.md and screenshots.
const BACKEND_PATH = path.resolve(__dirname, "../..", process.env.BACKEND_PATH || "../estapath-backend");

// WALKTHROUGH_MODE=production runs against the production-mode stack
// (docker compose --profile production, RUNBOOK.md §3): emails are read from
// the api-production service's JSON log, and results go to their own files.
const production = process.env.WALKTHROUGH_MODE === "production";
// Set by `npm run walkthrough` (run.mjs) for a full run only. Any other run
// (one scenario, a grep, Playwright started by hand) is partial: its results
// go under partial/ and no report is written, so it never overwrites a full
// pass (doc 10 §8 testing rules).
const fullRun = process.env.WALKTHROUGH_FULL_RUN === "1";
const RESULTS = path.resolve(__dirname, "../../walkthrough-results");

export const WALKTHROUGH = {
  production,
  fullRun,
  apiService: production ? "api-production" : "api",
  // The web server's service, for its "[server data]" lines (doc 10 §8).
  webService: production ? "web-production" : "web",
  // "phone" and "desktop", or "phone-production" and "desktop-production".
  projects: ["phone", "desktop"].map((name) => (production ? `${name}-production` : name)),
  appUrl: process.env.WALKTHROUGH_APP_URL || "http://localhost:3000",
  apiUrl: process.env.WALKTHROUGH_API_URL || "http://localhost:4000",
  backendPath: BACKEND_PATH,
  qaDir: path.join(BACKEND_PATH, "docs/qa"),
  // Not under test-results/: Playwright empties that folder at the start of
  // every run, including a normal e2e run started while a walkthrough runs.
  resultsDir: fullRun ? RESULTS : path.join(RESULTS, "partial"),
  screenshotsDir: screenshotsDir(fullRun, path.join(BACKEND_PATH, "docs/qa"), RESULTS),
  // Slow 3G for the phone pass: about 400 kbps down and up, 400 ms latency.
  slow3g: { latency: 400, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (400 * 1024) / 8 },
  // Chrome DevTools' own "Fast 4G" preset (doc 10 §8.15), in bytes per second
  // and milliseconds: its source has 9 Mbps down and 1.5 Mbps up, each × 0.9,
  // and a latency of 60 × 2.75. For the report-only 4G speed profile.
  fast4g: { latency: 60 * 2.75, downloadThroughput: ((9 * 1000 * 1000) / 8) * 0.9, uploadThroughput: ((1.5 * 1000 * 1000) / 8) * 0.9 },
};

export default defineConfig({
  testDir: ".",
  testMatch: /phase-\d+[a-z]?\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60 * 60_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  globalTeardown: "./report.ts",
  use: {
    baseURL: WALKTHROUGH.appUrl,
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    trace: "off",
    // Short links send buyers to WhatsApp or an outside page. Those hosts
    // point at this machine, so a buyer's browser follows the redirect
    // without anything reaching the real sites; the steps read where the
    // redirect pointed (P3-FIX A4).
    launchOptions: { args: ["--host-resolver-rules=MAP wa.me 127.0.0.1, MAP example.com 127.0.0.1"] },
  },
  projects: [
    { name: WALKTHROUGH.projects[0], use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: WALKTHROUGH.projects[1], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
});
