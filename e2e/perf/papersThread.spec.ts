import { execFile, execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { lagosDay, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { largestBuyer } from "./largestBuyer";

// Doc 18 §D, correction 10: the drawing thread, proved in the built image in
// production mode and not only in tests. QA records only.
//   WALKTHROUGH_MODE=production npm run perf:pages -- --project=papers-thread
const PEOPLE = 10;
const compose = (...args: string[]) => ["compose", "-f", "docker-compose.yml", "-f", "docker-compose.localdb.yml", "--profile", "production", ...args];
const options = { cwd: WALKTHROUGH.backendPath, encoding: "utf8", maxBuffer: 32 * 1024 * 1024, env: { ...process.env, RATE_LIMIT_PER_MINUTE: "5000", AUTH_RATE_LIMIT_PER_15_MINUTES: "5000" } } as const;
const docker = (...args: string[]) => execFileSync("docker", args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
const isWhole = (bytes: Buffer) => bytes.subarray(0, 5).toString() === "%PDF-" && bytes.subarray(-8).toString().includes("%%EOF");

// Run by Node inside the image, on the image's own compiled files.
const KILL_HALFWAY = `
const { paperService } = require("/app/dist/papers/service.js");
const times = (count, thing) => Array.from({ length: count }, () => thing);
const paper = {
  forLine: "For QA Buyer", title: "Statement of account", asAt: "As at 28 December 2026", totals: [{ label: "Paid in all", value: "₦25,000,000" }],
  sales: [{ title: "Plot 4", rows: [{ label: "Price", value: "₦15,000,000" }], instalments: times(60, { due: "28 December 2026", amount: "₦250,000", paid: "₦0", left: "₦250,000", words: "Not due yet" }) }],
  payments: times(100, { on: "28 December 2026", how: "Bank transfer", reference: "QA", amount: "₦250,000", receipt: "179-455-050" }),
  corrections: [], held: [], checking: [], notes: [], company: { name: "QA Homes" },
};
const drawing = { kind: "statement", paper, madeOn: "2026-12-28", logo: null, at: new Date("2026-12-28T10:00:00Z") };
(async () => {
  const whole = await paperService.draw(drawing);
  const ten = Promise.all(times(10, drawing).map((one) => paperService.draw(one)));
  const seat = paperService.seats[0];
  const first = seat.thread;
  await new Promise((resolve) => setTimeout(resolve, 20));
  const halfway = Boolean(seat.job);
  await first.terminate();
  const drawn = await ten;
  console.log("RESULT " + JSON.stringify({ compiled: require.resolve("/app/dist/papers/thread.js"), mode: process.env.NODE_ENV, halfway, isNew: seat.thread !== first, same: drawn.filter((bytes) => Buffer.compare(bytes, whole) === 0).length }));
  process.exit(0);
})();
`;

test("a thread killed halfway through a file is started again, and all ten files come out whole", () => {
  const output = docker(...compose("exec", "-T", WALKTHROUGH.apiService, "node", "-e", KILL_HALFWAY));
  const result = JSON.parse(output.split("RESULT ")[1]);
  console.log(result);
  expect(result).toEqual({ compiled: "/app/dist/papers/thread.js", mode: "production", halfway: true, isNew: true, same: PEOPLE });
});

test("the server stopped while files are drawn: whole files or a plain refusal, and it starts again", async ({ playwright }) => {
  test.setTimeout(5 * 60_000);
  const request = await playwright.request.newContext();
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);
  const { user } = await readApi(request, "/auth/me");
  const make = qaRecords(request, user.id);
  const { buyer } = await largestBuyer(make);
  const { statement } = await make.write("post", `/buyers/${buyer.id}/statements`, { asOf: lagosDay() });
  const file = () => request.get(`${WALKTHROUGH.apiUrl}/api/v1/buyers/${buyer.id}/statements/${statement.id}/file`, { timeout: 60_000 });
  const id = docker(...compose("ps", "-q", WALKTHROUGH.apiService)).trim();

  // Asked for one round after another until the server has gone.
  const seen = { whole: 0, broken: 0, refused: 0, cut: 0 };
  let stopped = false;
  const people = Array.from({ length: PEOPLE }, async () => {
    while (!stopped) {
      const res = await file().catch(() => null);
      if (!res) seen.cut++;
      else if (res.status() === 200) seen[isWhole(await res.body()) ? "whole" : "broken"]++;
      else {
        seen.refused++;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
  });
  await expect.poll(() => seen.whole, { timeout: 60_000 }).toBeGreaterThanOrEqual(PEOPLE);
  const began = Date.now();
  await new Promise<void>((resolve, reject) => execFile("docker", ["stop", "--time", "20", id], options, (error) => (error ? reject(error) : resolve())));
  const tookMs = Date.now() - began;
  stopped = true;
  await Promise.all(people);
  const { ExitCode } = JSON.parse(docker("inspect", id, "--format", "{{json .State}}"));
  console.log({ ...seen, tookMs, exitCode: ExitCode });
  docker("start", id);
  await expect.poll(async () => (await request.get(`${WALKTHROUGH.apiUrl}/api/v1/health`).catch(() => null))?.status(), { timeout: 90_000 }).toBe(200);
  const after = await file();
  expect(after.status()).toBe(200);
  expect(isWhole(await after.body())).toBe(true);
  // Stopped by itself, with every file it had begun handed over.
  expect(ExitCode).toBe(0);
  expect({ broken: seen.broken, cut: seen.cut }).toEqual({ broken: 0, cut: 0 });
  await request.dispose();
});
