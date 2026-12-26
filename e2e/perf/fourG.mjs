// npm run perf:4g: three phone runs on Chrome's "Fast 4G" preset, then their
// medians (doc 10 §8.15). A report only. PERF_LABEL is required and never
// used twice; the files go to perf-results/4g/, apart from every slow-3G check.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const results = path.resolve(dir, "../../perf-results/4g");
const label = process.env.PERF_LABEL;
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!label) stop("Set PERF_LABEL to a new name for this report.");
if (fs.existsSync(results) && fs.readdirSync(results).some((name) => name.startsWith(`${label}-`))) stop(`PERF_LABEL ${label} was used before. Use a new one.`);
process.exit(spawnSync("npx", ["playwright", "test", "-c", path.join(dir, "perf.config.ts"), "--project=phone-4g-report"], { stdio: "inherit" }).status ?? 1);
