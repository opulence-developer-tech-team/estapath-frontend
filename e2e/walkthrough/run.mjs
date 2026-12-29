// npm run walkthrough: each phase in its own Playwright process, in order.
// One process for the whole run (an hour on the phone pass) grew until the
// runner ran out of memory or crawled (P3-S7); a fresh process per phase
// keeps each one short. Extra arguments (e.g. --project=phone) pass through.
// First the backend's walkthrough:reset (P3-FIX A3) clears what earlier
// runs left in the demo companies and reseeds, so every run starts from the
// same data.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isFullRun, phasesIn, staleResults } from "./runKind.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const phases = phasesIn(fs.readdirSync(dir));

const backend = path.resolve(dir, "../..", process.env.BACKEND_PATH || "../estapath-backend");
// A run takes over an hour per device. On a Mac, idle sleep froze the whole
// stack for 16 minutes in the middle of one (6 December 2026): the database
// connection went stale and the browser session expired. caffeinate keeps the
// machine awake until this process exits.
if (process.platform === "darwin") {
  spawn("caffeinate", ["-i", "-s", "-w", String(process.pid)], { stdio: "ignore", detached: true }).unref();
}

console.log("── Walkthrough reset ──");
// Doc 18 §F: the production stack keeps its files in the store on this
// computer, so the reset erases them there. Its key is written in
// docker-compose.yml and opens nothing else.
const cloudFiles = {
  STORAGE_DRIVER: "s3",
  STORAGE_S3_ENDPOINT: "http://127.0.0.1:8333",
  STORAGE_S3_BUCKET: "estapath-files",
  STORAGE_S3_ACCESS_KEY_ID: "estapath-local",
  STORAGE_S3_SECRET_ACCESS_KEY: "only-on-this-computer",
};
const isProduction = process.env.WALKTHROUGH_MODE === "production";
const reset = spawnSync("npm", ["--prefix", backend, "run", "walkthrough:reset"], { encoding: "utf8", env: { ...process.env, ...(isProduction ? cloudFiles : {}) } });
// Only the reset's own lines: the connection line names the database host.
for (const line of `${reset.stdout}${reset.stderr}`.split("\n")) {
  if (/Walkthrough reset|Refused|Seed:|failed/i.test(line)) console.log(line);
}
if (reset.status !== 0) {
  console.error("The walkthrough reset failed; nothing was run.");
  process.exit(1);
}
// The demo company's own files, made when files were kept in the folder, go
// into the store as well (RUNBOOK §19). It only reads the database.
if (isProduction) {
  const copy = spawnSync("npm", ["--prefix", backend, "run", "storage:copy"], { encoding: "utf8", env: { ...process.env, ...cloudFiles, MONGODB_URI: process.env.WALKTHROUGH_RESET_MONGODB_URI } });
  for (const line of `${copy.stdout}${copy.stderr}`.split("\n")) if (/Files copied|Look at|copy stopped/.test(line)) console.log(line);
  if (copy.status !== 0) {
    console.error("The files could not be copied into the store; nothing was run.");
    process.exit(1);
  }
}

// A full run starts with no results of its projects from an earlier run;
// anything narrower writes under walkthrough-results/partial (runKind.mjs).
const args = process.argv.slice(2);
const fullRun = isFullRun(args);
if (fullRun) {
  const resultsDir = path.resolve(dir, "../../walkthrough-results");
  const projects = ["phone", "desktop"].map((name) => (process.env.WALKTHROUGH_MODE === "production" ? `${name}-production` : name));
  const names = fs.existsSync(resultsDir) ? fs.readdirSync(resultsDir) : [];
  for (const name of staleResults(names, projects, args)) fs.rmSync(path.join(resultsDir, name));
} else {
  console.log("A partial run: results go to walkthrough-results/partial and no report is written.");
}

let failed = false;
for (const phase of phases) {
  console.log(`\n── Walkthrough phase ${phase} ──`);
  const run = spawnSync(
    "npx",
    ["playwright", "test", "-c", path.join(dir, "walkthrough.config.ts"), `phase-${phase}.spec.ts`, ...args],
    { stdio: "inherit", env: { ...process.env, NODE_OPTIONS: "--max-old-space-size=4096", WALKTHROUGH_FULL_RUN: fullRun ? "1" : "" } }
  );
  if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
