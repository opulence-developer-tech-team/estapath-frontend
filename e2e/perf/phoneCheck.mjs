// npm run perf:phone: one speed check (RUNBOOK §14, doc 10 §8.14).
// 1. Three phone runs (pageSpeed.spec, chatRead.spec).
// 2. The medians and the check's result, even when a run failed: a failed
//    check is reported in full, not cut short.
// PERF_LABEL is required and never used twice. PERF_RECHECK_OF=<label> makes
// this the one second check a failed check may have.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const results = path.resolve(dir, "../../perf-results");
const label = process.env.PERF_LABEL;
const recheckOf = process.env.PERF_RECHECK_OF;

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!label) stop("Set PERF_LABEL to a new name for this check.");
if (fs.existsSync(results) && fs.readdirSync(results).some((name) => new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(?:[123]|medians|check)-phone\\.json$`).test(name))) stop(`PERF_LABEL ${label} was used before. Use a new one.`);
if (recheckOf && !fs.existsSync(path.join(results, `${recheckOf}-check-phone.json`))) stop(`No finished check called ${recheckOf} to run again.`);

const run = (...args) => spawnSync("npx", ["playwright", "test", "-c", path.join(dir, "perf.config.ts"), ...args], { stdio: "inherit" }).status === 0;
const runs = run("--project=phone");
const medians = run("--project=phone-median", "--no-deps");
process.exit(runs && medians ? 0 : 1);
