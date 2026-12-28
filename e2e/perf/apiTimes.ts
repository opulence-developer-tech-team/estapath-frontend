import { execFileSync } from "node:child_process";
import { expect } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// How long the API took for one kind of request, as its own request log says.
const logged = (since: string, line: RegExp) =>
  execFileSync("docker", ["compose", "logs", WALKTHROUGH.apiService, "--no-color", "--no-log-prefix", "--since", since], { cwd: WALKTHROUGH.backendPath, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] })
    .split("\n")
    .map((text) => text.match(line)?.[1])
    .filter((ms): ms is string => Boolean(ms))
    .map(Number)
    .sort((a, b) => a - b);

export interface ApiTimes {
  what: string;
  requests: number;
  medianMs: number;
  p95Ms: number;
  slowestMs: number;
  budgetMs: number;
}

// `route`: the path after /api/v1, as a pattern. The requests are made one
// after another by `make`, `count` of them.
export const timed = async (what: string, method: string, route: string, status: number, budgetMs: number, count: number, make: (index: number) => Promise<unknown>): Promise<ApiTimes> => {
  await new Promise((resolve) => setTimeout(resolve, 1_500));
  const since = new Date().toISOString();
  for (let index = 0; index < count; index++) await make(index);
  const line = new RegExp(`\\[${method}\\] /api/v1${route}(?:\\?\\S*)? .*- status: \\[${status}\\] - duration: \\[(\\d+)ms\\]`);
  let times: number[] = [];
  await expect.poll(() => (times = logged(since, line)).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(count);
  const at = (share: number) => times[Math.min(times.length - 1, Math.ceil(times.length * share) - 1)];
  return { what, requests: times.length, medianMs: at(0.5), p95Ms: at(0.95), slowestMs: times.at(-1)!, budgetMs };
};
