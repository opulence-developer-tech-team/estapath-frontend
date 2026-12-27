import fs from "node:fs";
import path from "node:path";
import { BrowserContext } from "@playwright/test";
import { PERF } from "./perf.config";

export const TRACES_DIR = path.join(PERF.outDir, "traces");

// Doc 10 §8.14: watches one visit, and keeps what it saw only when asked. Two
// files: the actions (.zip, `npx playwright show-trace`) and every request
// with its times (.har, a browser's network panel opens it). Playwright's
// trace holds requests only when it also takes page snapshots, and those
// would slow the visit being timed. No response bodies are kept.
export const watchVisit = async (context: BrowserContext) => {
  fs.mkdirSync(TRACES_DIR, { recursive: true });
  const watching = path.join(TRACES_DIR, `watching-${process.pid}-${Date.now()}.har`);
  await context.tracing.start({ screenshots: false, snapshots: false, sources: false });
  await context.tracing.startHar(watching, { content: "omit" });
  return async (keepAs?: string) => {
    await context.tracing.stopHar();
    await context.tracing.stop(keepAs ? { path: path.join(TRACES_DIR, `${keepAs}.zip`) } : undefined);
    if (keepAs) fs.renameSync(watching, path.join(TRACES_DIR, `${keepAs}.har`));
    else fs.rmSync(watching);
  };
};
