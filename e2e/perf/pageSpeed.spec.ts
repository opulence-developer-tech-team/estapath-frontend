import fs from "node:fs";
import path from "node:path";
import { Browser, BrowserContext, expect, test, TestInfo } from "@playwright/test";
import { greeting, isPhone, seedPassword, SEEDED, throttle } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { measureInApp, measureLoad, ScreenTiming, Visit } from "./measure";
import { CONTENT_BUDGET_MS, perfScreens } from "./screens";
import { outDirOf, PERF, PHONE_4G, runFile } from "./perf.config";
import { contentMisses, usableOverLimit } from "./limits";

const ACCESS_COOKIE = "estapath_at";
const CHAT_SCREENS = ["Chat review", "Imported messages"];

// A new browser with a session that has just started: signed in through the
// API, so every first visit has a fresh 15-minute access cookie (a run takes
// longer than 15 minutes, so one sign-in for the whole run would turn the
// later first visits into expired-cookie visits).
const signedInContext = async (browser: Browser, testInfo: TestInfo, email = SEEDED.owner): Promise<BrowserContext> => {
  const { viewport, hasTouch } = testInfo.project.use;
  const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport, hasTouch });
  const res = await context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" },
    data: { email, password: seedPassword() },
  });
  expect(res.status(), "sign in").toBe(200);
  return context;
};

// Each main screen four ways: a first visit (a new browser, nothing cached,
// a fresh session), a return visit (scripts cached), a first visit after the
// access cookie has expired, and from inside the app. The phone runs on slow
// 3G; the phone-4g project on Fast 4G (doc 10 §8.15).
test("time to content, time to usable and API calls per screen", async ({ page, browser }, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: greeting("Adaeze") })).toBeVisible();
  const screens = await perfScreens(page);

  const results: ScreenTiming[] = [];
  for (const { screen, path: url, email } of screens) {
    const context = await signedInContext(browser, testInfo, email);
    // Doc 10 §8.14: the trace of a first visit over the content limit is
    // kept on disk (perf-results/ is never committed: a trace holds the test
    // session's cookies). It records requests and actions only: screenshots
    // and page snapshots would slow the visit being timed.
    await context.tracing.start({ screenshots: false, snapshots: false, sources: false });
    const fresh = await context.newPage();
    await throttle(fresh, testInfo);
    const first = await measureLoad(fresh, screen, url, Visit.First);
    results.push(first);
    const missed = testInfo.project.name !== PHONE_4G && contentMisses([[first]]).length > 0;
    await context.tracing.stop(missed ? { path: path.join(PERF.outDir, "traces", `${PERF.label}-${testInfo.project.name}-${testInfo.repeatEachIndex + 1}-${screen.replace(/\W+/g, "-").toLowerCase()}.zip`) } : undefined);
    results.push(await measureLoad(fresh, screen, url, Visit.Return));
    await context.close();

    if (url.startsWith("/e/")) continue;
    // After more than 15 minutes idle the browser has dropped the access
    // cookie; the refresh cookie is still there.
    const idle = await signedInContext(browser, testInfo, email);
    await idle.clearCookies({ name: ACCESS_COOKIE });
    const later = await idle.newPage();
    await throttle(later, testInfo);
    results.push(await measureLoad(later, screen, url, Visit.ExpiredCookie));
    await idle.close();
  }

  // From inside the app, with a fresh session, starting on a screen that
  // isn't measured (Estates), so every tap is a real navigation.
  const onEstates = async (email?: string) => {
    const context = await signedInContext(browser, testInfo, email);
    const tapping = await context.newPage();
    await throttle(tapping, testInfo);
    await tapping.goto("/estates");
    await expect(tapping.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible({ timeout: 90_000 });
    // Its own list read too: still in flight on slow 3G, it reached the API
    // inside the first tap's window and was counted there (dc-slice1 run).
    await expect(tapping.getByRole("list", { name: "Estates" }).filter({ visible: true })).toBeVisible({ timeout: 90_000 });
    return tapping;
  };
  const tapper = await onEstates();
  const inside = screens.filter((row) => !row.path.startsWith("/e/"));
  for (let round = 0; round < 2; round++) for (const { screen, path: url } of inside.filter((row) => !row.email)) results.push(await measureInApp(tapper, screen, url));
  // A rep's own screen: twice too, from Estates each time.
  for (const { screen, path: url, email } of inside.filter((row) => row.email)) {
    const theirs = await onEstates(email);
    results.push(await measureInApp(theirs, screen, url));
    await theirs.goBack();
    await expect(theirs.getByRole("heading", { level: 1, name: "Estates" }).filter({ visible: true })).toBeVisible({ timeout: 90_000 });
    results.push(await measureInApp(theirs, screen, url));
    await theirs.context().close();
  }
  // Closing section 3 (25 December 2026): the two chat screens opened by a
  // tap from their buyer's page, the way a rep reaches them.
  for (const { screen, path: url } of screens.filter((row) => CHAT_SCREENS.includes(row.screen))) {
    const buyerPath = url.split("/").slice(0, 3).join("/");
    await tapper.goto(buyerPath);
    await expect(tapper.getByRole("link", { name: "Import a WhatsApp chat" }).filter({ visible: true }).first()).toBeVisible({ timeout: 90_000 });
    results.push(await measureInApp(tapper, `${screen} (tap from the buyer)`, url));
  }
  await tapper.context().close();

  fs.mkdirSync(outDirOf(testInfo.project.name), { recursive: true });
  fs.writeFileSync(runFile(PERF.label, testInfo.project.name, testInfo.repeatEachIndex), JSON.stringify(results, null, 2));
  for (const row of results) {
    console.log(
      `${testInfo.project.name.padEnd(9)}${row.visit.padEnd(15)} ${row.screen.padEnd(22)} content ${String(row.mainContentMs).padStart(6)} ms  usable ${String(row.usableMs ?? "-").padStart(6)} ms  browser ${row.apiCalls.length}  server ${row.serverCalls.length}  ${Math.round(row.jsBytes / 1024)} KB JS  fonts ${row.fonts.join("+") || "-"} ${Math.round(row.fontBytes / 1024)} KB  latin-ext chars ${row.latinExtChars.join(" ") || "-"}  load ${row.machine.load1}/${row.machine.cores}  free ${row.machine.freeMb} MB (available ${row.machine.availableMb})  ${row.duplicates.join(", ")}`
    );
  }

  // The 4G profile is a report: no pass or fail limit.
  if (testInfo.project.name === PHONE_4G) return;

  // The budget (RUNBOOK §14): content visible within 2.5 s on a first visit
  // with a fresh session, for every screen built server-first (doc 10 §8).
  // A miss fails the run.
  const misses = contentMisses([results]);
  expect(misses.map((row) => `${row.screen}: ${row.mainContentMs} ms`), `content visible within ${CONTENT_BUDGET_MS} ms`).toEqual([]);

  // "Usable" on a phone's first visit must not slip past its limit (doc 10
  // §8.13, 24 December 2026): a limit against getting worse, not the goal
  // (limits.ts). Decision 2.2 (25 December 2026): the median of the three
  // phone runs is held to it, in medians.spec.ts; one run over is reported
  // here, not failed.
  if (isPhone(testInfo)) {
    for (const over of usableOverLimit(results)) console.log(`run ${testInfo.repeatEachIndex + 1} over a limit (the median decides): ${over}`);
  }
});
