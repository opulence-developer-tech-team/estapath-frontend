import fs from "node:fs";
import { Browser, expect, Page, test, TestInfo } from "@playwright/test";
import { newCompany } from "../walkthrough/office";
import { qaEmail, runId, throttle } from "../walkthrough/support";
import { CONTENT_BUDGET_MS, PHONE_RUNS } from "./limits";
import { mainContent, measureLoad, ScreenTiming, Visit } from "./measure";
import { machineNow } from "./machine";
import { PERF, runFile } from "./perf.config";
import { noteFrames, shownSince } from "./shown";

// Doc 19 §G3: Part 8.2's own screens, each a first visit in a new browser: the
// setup, Home with the checklist, and the page that finishes signing in with
// Google (the test Google service, RUNBOOK §21). On a QA company of its own.
//   PERF_LABEL=x npm run perf:pages -- --project=phone-first-hour
//   PERF_LABEL=x npm run perf:pages -- --project=desktop-first-hour
type Row = Pick<ScreenTiming, "screen" | "mainContentMs" | "shownMs" | "usableMs" | "machine">;

const inNewBrowser = async (browser: Browser, testInfo: TestInfo, state: object, run: (page: Page) => Promise<Row>) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, hasTouch, storageState: { ...state, origins: [] } as { cookies: []; origins: [] } });
  const page = await context.newPage();
  await throttle(page, testInfo);
  const row = await run(page);
  await context.close();
  return row;
};

test("a new company's first screens, opened for the first time", async ({ browser }, testInfo) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const id = runId();
  const owner = await browser.newContext({ baseURL, viewport, hasTouch });
  await newCompany(await owner.newPage(), `QA Perf First Hour ${id}`, qaEmail("perf-hour", testInfo.project.name, id));
  const session = await owner.storageState();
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
  rows.push(
    await inNewBrowser(browser, testInfo, waiting, async (fresh) => {
      await fresh.goto("about:blank");
      await noteFrames(fresh);
      const machine = await machineNow();
      const started = Date.now();
      await fresh.goto("/google", { waitUntil: "commit" });
      let mainContentMs = 0;
      let usableMs = 0;
      const create = fresh.getByRole("button", { name: "Create my company" }).filter({ visible: true });
      await Promise.all([mainContent(fresh).then(() => void (mainContentMs = Date.now() - started)), expect(create).toBeEnabled().then(() => void (usableMs = Date.now() - started))]);
      return { screen: "Finishing with Google", mainContentMs, shownMs: await shownSince(fresh, 0), usableMs, machine };
    })
  );

  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(runFile(PERF.label, testInfo.project.name, testInfo.repeatEachIndex), JSON.stringify(rows, null, 2));
  for (const row of rows) console.log(`${testInfo.project.name} run ${testInfo.repeatEachIndex + 1}  ${row.screen}: content ${row.mainContentMs} ms (the frame itself ${row.shownMs}), usable ${row.usableMs} ms, load ${row.machine.load1}, ${row.machine.availableMb} MB free`);
  if (!testInfo.project.name.startsWith("phone")) return;
  expect(rows.filter(({ mainContentMs }) => mainContentMs > CONTENT_BUDGET_MS).map(({ screen, mainContentMs }) => `${screen}: content ${mainContentMs} ms`)).toEqual([]);
  if (testInfo.repeatEachIndex !== PHONE_RUNS - 1) return;
  const runs = Array.from({ length: PHONE_RUNS }, (_, repeat) => JSON.parse(fs.readFileSync(runFile(PERF.label, testInfo.project.name, repeat), "utf8")) as Row[]);
  rows.forEach(({ screen }, index) => console.log(`${screen}: median usable ${runs.map((run) => run[index].usableMs!).sort((a, b) => a - b)[1]} ms`));
});
