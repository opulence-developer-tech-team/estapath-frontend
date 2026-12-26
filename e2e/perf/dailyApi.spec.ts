import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { NEW_PASSWORD, nextEmail, SEEDED, seedPassword } from "../walkthrough/support";
import { qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { PERF } from "./perf.config";

// Doc 15 §12, the API's own time: GET /daily-list for a rep with 500 buyers,
// 60 of them on the list, then 200: 30 requests each, as the request log
// timed them. The budget is 300 ms at the 95th percentile (RUNBOOK §14), held
// for the 60 rows; the 200 are reported beside it. QA records, no money.
//
//   PERF_LABEL=x npm run perf:pages -- --project=daily-api
const BUYERS = 500;
const REQUESTS = 30;
const BUDGET_MS = 300;
const TIMED = /\[GET\] \/api\/v1\/daily-list\b(?!\/).* - status: \[200\] - duration: \[(\d+)ms\]/;

const loggedTimes = (since: string) =>
  execFileSync("docker", ["compose", "logs", WALKTHROUGH.apiService, "--no-color", "--no-log-prefix", "--since", since], { cwd: WALKTHROUGH.backendPath, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] })
    .split("\n")
    .map((line) => line.match(TIMED)?.[1])
    .filter((ms): ms is string => Boolean(ms))
    .map(Number)
    .sort((a, b) => a - b);

test("GET /daily-list for a rep with 500 buyers", async ({ browser }) => {
  const office = await browser.newContext();
  const theirs = await browser.newContext();
  const post = (request: typeof office.request, route: string, data: unknown) => request.post(`${WALKTHROUGH.apiUrl}/api/v1${route}`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data });
  expect((await post(office.request, "/auth/login", { email: SEEDED.owner, password: seedPassword() })).status()).toBe(200);
  const email = `qa+perf-${Date.now().toString(36)}@example.com`;
  await qaRecords(office.request).write("post", "/invitations", { email, role: "sales_rep", firstName: "Temi" });
  const page = await theirs.newPage();
  await page.goto((await nextEmail(email, 0)).link!);
  await page.getByLabel("Last name").fill("Perf");
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Join team" }).click();
  await expect(page).toHaveURL(/\/today$/);
  await page.close();
  const { user } = await readApi(theirs.request, "/auth/me");
  const make = qaRecords(office.request, user.id);
  const planned: string[] = [];
  const add = async (from: number, to: number) => {
    for (let at = from; at < to; at += 10)
      await Promise.all(Array.from({ length: Math.min(10, to - at) }, async (_, more) => {
        const due = at + more < 60;
        const { id } = await make.buyer("Many", due ? make.due(-1 - ((at + more) % 30)) : make.due(10));
        if (!due) planned.push(id);
      }));
  };
  await add(0, BUYERS);

  const measure = async (rows: number) => {
    expect((await readApi(theirs.request, "/daily-list")).total).toBe(rows);
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    const since = new Date().toISOString();
    for (let request = 0; request < REQUESTS; request++) await readApi(theirs.request, "/daily-list");
    let times: number[] = [];
    await expect.poll(() => (times = loggedTimes(since)).length, { timeout: 20_000 }).toBeGreaterThanOrEqual(REQUESTS);
    const at = (share: number) => times[Math.min(times.length - 1, Math.ceil(times.length * share) - 1)];
    return { buyers: BUYERS, rows, requests: times.length, medianMs: at(0.5), p95Ms: at(0.95), slowestMs: times.at(-1)! };
  };
  const sixty = await measure(60);
  for (const id of planned.slice(0, 140)) await make.write("patch", `/buyers/${id}/next-action`, make.due(-2));
  const twoHundred = await measure(200);
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-daily-api.json`), JSON.stringify([sixty, twoHundred], null, 2));
  for (const row of [sixty, twoHundred]) console.log(`GET /daily-list, ${row.buyers} buyers, ${row.rows} rows: median ${row.medianMs} ms, p95 ${row.p95Ms} ms, slowest ${row.slowestMs} ms of ${row.requests}`);
  expect(sixty.p95Ms).toBeLessThan(BUDGET_MS);
  await office.close();
  await theirs.close();
});
