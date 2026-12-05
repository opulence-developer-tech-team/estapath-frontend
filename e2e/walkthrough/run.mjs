// npm run walkthrough: each phase in its own Playwright process, in order.
// One process for the whole run (an hour on the phone pass) grew until the
// runner ran out of memory or crawled (P3-S7); a fresh process per phase
// keeps each one short. Extra arguments (e.g. --project=phone) pass through.
import { spawnSync } from "node:child_process";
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
