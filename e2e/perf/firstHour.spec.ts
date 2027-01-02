import crypto from "node:crypto";
import fs from "node:fs";
import { Browser, expect, Page, test, TestInfo } from "@playwright/test";
import { newCompany } from "../walkthrough/office";
import { NEW_PASSWORD, nextEmail, qaEmail, runId, throttle } from "../walkthrough/support";
import { CONTENT_BUDGET_MS, FIRST_HOUR_LIMIT_MS, PHONE_RUNS } from "./limits";
import { mainContent, measureLoad, ScreenTiming, Visit } from "./measure";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { machineNow } from "./machine";
import { PERF, runFile } from "./perf.config";
import { buttonAt, noteButtons, noteFrames, shownSince } from "./shown";

// Doc 19 §G3: Part 8.2's own screens, each a first visit in a new browser: the
// setup, Home with the checklist, the page that finishes signing in with
// Google (the test Google service, RUNBOOK §21), and Today under a rep's tour. On a QA company of its own.
//   PERF_LABEL=x npm run perf:pages -- --project=phone-first-hour
//   PERF_LABEL=x npm run perf:pages -- --project=desktop-first-hour
type Row = Pick<ScreenTiming, "screen" | "mainContentMs" | "shownMs" | "usableMs" | "machine"> & { thenMs?: number };

const inNewBrowser = async (browser: Browser, testInfo: TestInfo, state: object, run: (page: Page) => Promise<Row>) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, hasTouch, storageState: { ...state, origins: [] } as { cookies: []; origins: [] } });
  const page = await context.newPage();
  await throttle(page, testInfo);
  const row = await run(page);
  await context.close();
  return row;
};

// Usable: the screen's own button can be pressed. `then`: a button of a part
// that the page fetches after that, a figure of its own.
const openWithButton = async (page: Page, screen: string, url: string, button: string, then?: string): Promise<Row> => {
  await page.goto("about:blank");
  await noteFrames(page);
  await noteButtons(page, then ? [button, then] : [button]);
  const machine = await machineNow();
  const started = Date.now();
  await page.goto(url, { waitUntil: "commit" });
  let mainContentMs = 0;
  let usableMs = 0;
  await Promise.all([mainContent(page).then(() => void (mainContentMs = Date.now() - started)), buttonAt(page, button).then((at) => void (usableMs = at))]);
  return { screen, mainContentMs, shownMs: await shownSince(page, 0), usableMs, ...(then && { thenMs: await buttonAt(page, then) }), machine };
};

test("a new company's first screens, opened for the first time", async ({ browser }, testInfo) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const id = runId();
  const owner = await browser.newContext({ baseURL, viewport, hasTouch });
  await newCompany(await owner.newPage(), `QA Perf First Hour ${id}`, qaEmail("perf-hour", testInfo.project.name, id));
  const session = await owner.storageState();
  const invited = qaEmail("perf-rep", testInfo.project.name, id);
  const sent = await owner.request.post(`${WALKTHROUGH.apiUrl}/api/v1/invitations`, {
    headers: { "Idempotency-Key": crypto.randomUUID(), Origin: WALKTHROUGH.appUrl },
    data: { email: invited, role: "sales_rep", firstName: "Ngozi", permissions: ["record_payments"] },
  });
  expect(sent.ok(), `the invitation: ${sent.status()}`).toBe(true);
  await owner.close();

  const rows: Row[] = [];
  for (const [screen, url] of [["Setup", "/setup"], ["Home with the checklist", "/dashboard"]])
    rows.push(await inNewBrowser(browser, testInfo, session, (page) => measureLoad(page, screen, url, Visit.First)));

  const visitor = await browser.newContext({ baseURL, viewport, hasTouch });
  const page = await visitor.newPage();
  await page.goto("/sign-up");
  await page.getByRole("button", { name: "Sign up with Google" }).filter({ visible: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(qaEmail("perf-google", testInfo.project.name, id));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/google$/);
  const waiting = await visitor.storageState();
  await visitor.close();
  rows.push(await inNewBrowser(browser, testInfo, waiting, (fresh) => openWithButton(fresh, "Finishing with Google", "/google", "Create my company")));

  // A rep's first visit: joined on one browser, opened on another.
  const joining = await browser.newContext({ baseURL, viewport, hasTouch });
  const join = await joining.newPage();
  await join.goto((await nextEmail(invited, 0)).link!);
  await join.getByLabel("Last name", { exact: true }).fill("Eze");
  await join.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await join.getByLabel("Confirm password", { exact: true }).fill(NEW_PASSWORD);
  await join.getByRole("button", { name: "Join team" }).click();
  await expect(join.getByRole("dialog").getByRole("button", { name: "Next" })).toBeVisible();
  const rep = await joining.storageState();
  await joining.close();
  rows.push(await inNewBrowser(browser, testInfo, rep, (fresh) => openWithButton(fresh, "Today under the tour", "/today", viewport!.width < 640 ? "More" : "Sign out", "Next")));

  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(runFile(PERF.label, testInfo.project.name, testInfo.repeatEachIndex), JSON.stringify(rows, null, 2));
  for (const row of rows) console.log(`${testInfo.project.name} run ${testInfo.repeatEachIndex + 1}  ${row.screen}: content ${row.mainContentMs} ms (the frame itself ${row.shownMs}), usable ${row.usableMs} ms${row.thenMs ? ` (the tour's own button ${row.thenMs})` : ""}, load ${row.machine.load1}, ${row.machine.availableMb} MB free`);
  if (!testInfo.project.name.startsWith("phone")) return;
  expect(rows.filter(({ mainContentMs }) => mainContentMs > CONTENT_BUDGET_MS).map(({ screen, mainContentMs }) => `${screen}: content ${mainContentMs} ms`)).toEqual([]);
  if (testInfo.repeatEachIndex !== PHONE_RUNS - 1) return;
  const runs = Array.from({ length: PHONE_RUNS }, (_, repeat) => JSON.parse(fs.readFileSync(runFile(PERF.label, testInfo.project.name, repeat), "utf8")) as Row[]);
  const medians = rows.map(({ screen }, index) => ({ screen, median: runs.map((run) => run[index].usableMs!).sort((a, b) => a - b)[1] }));
  for (const { screen, median } of medians) console.log(`${screen}: median usable ${median} ms, limit ${FIRST_HOUR_LIMIT_MS}`);
  expect(medians.filter(({ median }) => median > FIRST_HOUR_LIMIT_MS)).toEqual([]);
});
