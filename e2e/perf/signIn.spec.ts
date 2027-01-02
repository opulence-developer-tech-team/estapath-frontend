import fs from "node:fs";
import { expect, Page, test } from "@playwright/test";
import { signInContent, signUpContent } from "@/resources/auth";
import { throttle } from "../walkthrough/support";
import { PHONE_RUNS, SIGNED_OUT_LIMIT_MS, SIGNED_OUT_SCREENS, signedOutOver } from "./limits";
import { Machine, machineNow } from "./machine";
import { mainContent } from "./measure";
import { PERF, runFile } from "./perf.config";
import { noteFrames, shownSince } from "./shown";

// Doc 19 §G3: sign in and sign up as a stranger sees them for the first
// time. Content: the heading is shown. Usable: the form does what it is for
// (sign in goes on to the password; sign up can be sent, so the country and
// its currency are there). Three phone runs on slow 3G and one desktop run:
//   PERF_LABEL=x npm run perf:pages -- --project=phone-signed-out
//   PERF_LABEL=x npm run perf:pages -- --project=desktop-signed-out
interface Row {
  screen: string;
  contentMs: number;
  // The same moment, noted by the page in the frame itself (shown.ts).
  shownMs: number | null;
  usableMs: number;
  bytes: number;
  scriptBytes: number;
  machine: Machine;
}

// The moment itself, on the page's own clock. Playwright looks about every
// half second, so a page ready just after a look was charged 500 ms more:
// on 2 January 2027 the same build gave 5,390 or 5,880 ms by chance.
const noteAwake = (page: Page) =>
  page.addInitScript(() => {
    const look = () => {
      const button = document.querySelector<HTMLButtonElement>('form button[type="submit"]');
      const currency = document.querySelector<HTMLInputElement>('input[name="currency"]');
      const ready = button && !button.disabled && (location.pathname !== "/sign-up" || !!currency?.value);
      if (ready) (window as unknown as { awakeAt: number }).awakeAt = performance.now();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const awakeAt = async (page: Page) => {
  const at = await page.waitForFunction(() => (window as unknown as { awakeAt?: number }).awakeAt, null, { timeout: 90_000 });
  return Math.round((await at.jsonValue())!);
};

// And the form then does what it is for.
const WORKS: Record<string, (page: Page) => Promise<void>> = {
  "Sign in": async (page) => {
    await page.getByLabel(signInContent.email, { exact: true }).fill("ada@example.com");
    await page.getByRole("button", { name: signInContent.next, exact: true }).click();
    await expect(page.getByLabel(signInContent.password, { exact: true })).toBeVisible();
  },
  "Sign up": async (page) => {
    await expect(page.getByLabel(signUpContent.currency, { exact: true })).toHaveValue(/^[A-Z]{3}$/);
    await expect(page.getByRole("button", { name: signUpContent.submit, exact: true })).toBeEnabled();
  },
};

test("sign in and sign up, opened for the first time", async ({ browser }, testInfo) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const rows: Row[] = [];
  for (const { screen, path } of SIGNED_OUT_SCREENS) {
    const context = await browser.newContext({ baseURL, viewport, hasTouch });
    const page = await context.newPage();
    await throttle(page, testInfo);
    await page.goto("about:blank");
    await noteFrames(page);
    await noteAwake(page);
    let bytes = 0;
    let scriptBytes = 0;
    const sizes: Promise<void>[] = [];
    page.on("requestfinished", (request) => {
      sizes.push(
        request.sizes().then((size) => {
          bytes += size.responseBodySize;
          if (request.resourceType() === "script") scriptBytes += size.responseBodySize;
        }, () => undefined)
      );
    });
    const machine = await machineNow();
    const started = Date.now();
    await page.goto(path, { waitUntil: "commit" });
    let contentMs = 0;
    let usableMs = 0;
    await Promise.all([mainContent(page).then(() => void (contentMs = Date.now() - started)), awakeAt(page).then((at) => void (usableMs = at))]);
    await WORKS[screen](page);
    const shownMs = await shownSince(page, 0);
    await page.waitForLoadState("networkidle");
    await Promise.all(sizes);
    rows.push({ screen, contentMs, shownMs, usableMs, bytes, scriptBytes, machine });
    await context.close();
  }
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(runFile(PERF.label, testInfo.project.name, testInfo.repeatEachIndex), JSON.stringify(rows, null, 2));
  for (const row of rows) console.log(`${testInfo.project.name} run ${testInfo.repeatEachIndex + 1}  ${row.screen}: content ${row.contentMs} ms (the frame itself ${row.shownMs}), usable ${row.usableMs} ms, ${Math.round(row.bytes / 1024)} KB (scripts ${Math.round(row.scriptBytes / 1024)} KB), load ${row.machine.load1}, ${row.machine.availableMb} MB free`);
  if (!testInfo.project.name.startsWith("phone")) return;
  // Content on every run; "usable" by the median, after the third.
  expect(signedOutOver([rows]).content).toEqual([]);
  if (testInfo.repeatEachIndex !== PHONE_RUNS - 1) return;
  const runs = Array.from({ length: PHONE_RUNS }, (_, repeat) => JSON.parse(fs.readFileSync(runFile(PERF.label, testInfo.project.name, repeat), "utf8")) as Row[]);
  const { medians, usable } = signedOutOver(runs);
  for (const [screen, median] of Object.entries(medians)) console.log(`${screen}: median usable ${median} ms, limit ${SIGNED_OUT_LIMIT_MS[screen] ?? "none yet"}`);
  expect(usable).toEqual([]);
});
