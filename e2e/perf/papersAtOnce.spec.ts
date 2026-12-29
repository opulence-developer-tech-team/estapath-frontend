import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { lagosDay, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { largestBuyer } from "./largestBuyer";
import { PERF } from "./perf.config";

// Doc 18 §D: ten people open the largest statement's file at the same moment,
// and somebody else asks for something ordinary meanwhile. As this computer
// sees the answers. A report: no limit. QA records only.
//
//   PERF_LABEL=x npm run perf:pages -- --project=papers-at-once
const PEOPLE = 10;
const ROUNDS = 5;

const at = (values: number[], part: number) => Math.round([...values].sort((a, b) => a - b)[Math.max(0, Math.ceil(part * values.length) - 1)]);

test("ten statement files at once, and an ordinary request meanwhile", async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);
  const { user } = await readApi(request, "/auth/me");
  const make = qaRecords(request, user.id);
  const { buyer } = await largestBuyer(make);
  const { statement } = await make.write("post", `/buyers/${buyer.id}/statements`, { asOf: lagosDay() });
  const timed = async (route: string) => {
    const started = performance.now();
    const res = await request.get(`${WALKTHROUGH.apiUrl}/api/v1${route}`);
    await res.body();
    expect(res.status(), route).toBe(200);
    return performance.now() - started;
  };
  const file = () => timed(`/buyers/${buyer.id}/statements/${statement.id}/file`);
  const ordinary = () => timed("/auth/me");

  const [quiet, alone, together, meanwhile, reads, besideReads]: number[][] = [[], [], [], [], [], []];
  for (let turn = 0; turn < 5; turn++) await file();
  for (let turn = 0; turn < 40; turn++) quiet.push(await ordinary());
  for (let turn = 0; turn < 20; turn++) alone.push(await file());
  const crowd = async (open: () => Promise<number>, theirs: number[], others: number[]) => {
    for (let round = 0; round < ROUNDS; round++) {
      let busy = true;
      // One ordinary request after another, for as long as the ten take.
      const beside = (async () => {
        while (busy) others.push(await ordinary());
      })();
      theirs.push(...(await Promise.all(Array.from({ length: PEOPLE }, open))));
      busy = false;
      await beside;
    }
  };
  await crowd(file, together, meanwhile);
  // The same statement read on screen, with no file drawn: what is left once
  // the drawing is somewhere else.
  await crowd(() => timed(`/buyers/${buyer.id}/statement`), reads, besideReads);
  const row = (what: string, values: number[]) => ({ what, requests: values.length, medianMs: at(values, 0.5), p95Ms: at(values, 0.95), slowestMs: at(values, 1) });
  const rows = [row("An ordinary request, quiet", quiet), row("A file, one at a time", alone), row(`A file, ${PEOPLE} at once`, together), row(`An ordinary request while ${PEOPLE} files are made`, meanwhile), row(`The statement on screen, ${PEOPLE} at once`, reads), row(`An ordinary request while ${PEOPLE} are read`, besideReads)];
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-papers-at-once.json`), JSON.stringify(rows, null, 2));
  for (const { what, requests, medianMs, p95Ms, slowestMs } of rows) console.log(`${what}: median ${medianMs} ms, p95 ${p95Ms} ms, slowest ${slowestMs} ms of ${requests}`);
  await request.dispose();
});
