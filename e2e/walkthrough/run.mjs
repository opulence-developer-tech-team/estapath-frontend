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

const dir = path.dirname(fileURLToPath(import.meta.url));
const phases = fs
  .readdirSync(dir)
  .map((name) => name.match(/^phase-(\d+)\.spec\.ts$/)?.[1])
  .filter(Boolean)
  .map(Number)
  .sort((a, b) => a - b);

const backend = path.resolve(dir, "../..", process.env.BACKEND_PATH || "../estapath-backend");
// A run takes over an hour per device. On a Mac, idle sleep froze the whole
// stack for 16 minutes in the middle of one (6 December 2026): the database
// connection went stale and the browser session expired. caffeinate keeps the
// machine awake until this process exits.
if (process.platform === "darwin") {
  spawn("caffeinate", ["-i", "-s", "-w", String(process.pid)], { stdio: "ignore", detached: true }).unref();
}

console.log("── Walkthrough reset ──");
const reset = spawnSync("npm", ["--prefix", backend, "run", "walkthrough:reset"], { encoding: "utf8" });
// Only the reset's own lines: the connection line names the database host.
for (const line of `${reset.stdout}${reset.stderr}`.split("\n")) {
  if (/Walkthrough reset|Refused|Seed:|failed/i.test(line)) console.log(line);
}
if (reset.status !== 0) {
  console.error("The walkthrough reset failed; nothing was run.");
  process.exit(1);
}

let failed = false;
for (const phase of phases) {
  console.log(`\n── Walkthrough phase ${phase} ──`);
  const run = spawnSync(
    "npx",
    ["playwright", "test", "-c", path.join(dir, "walkthrough.config.ts"), `phase-${phase}.spec.ts`, ...process.argv.slice(2)],
    { stdio: "inherit", env: { ...process.env, NODE_OPTIONS: "--max-old-space-size=4096" } }
  );
  if (run.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
