import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Page speed (11 December, Part B) against the running Docker stack:
//   PERF_LABEL=before|after npm run perf:pages
// writes perf-results/<label>-<project>.json. The phone runs on slow 3G.
export const PERF = { outDir: path.resolve(__dirname, "../../perf-results"), label: process.env.PERF_LABEL || "now" };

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
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop", use: { viewport: { width: 1280, height: 800 } } },
  ],
});
