import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { greeting, isPhone, seedPassword, SEEDED, throttle } from "../walkthrough/support";
import { measureInApp, measureLoad, ScreenTiming, Visit } from "./measure";
import { perfScreens } from "./screens";
import { PERF } from "./perf.config";

// Each main screen three ways: a first visit (a new browser, nothing cached),
// a return visit (scripts cached) and from inside the app. The phone runs on
// slow 3G.
test("time to main content and API calls per screen", async ({ page, browser }, testInfo) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: greeting("Adaeze") })).toBeVisible();
  const screens = await perfScreens(page);
  const signedIn = await page.context().storageState();

  const results: ScreenTiming[] = [];
  const { viewport, hasTouch } = testInfo.project.use;
  for (const { screen, path: url } of screens) {
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport, hasTouch, storageState: signedIn });
    const fresh = await context.newPage();
    await throttle(fresh, testInfo);
    results.push(await measureLoad(fresh, screen, url, Visit.First));
    results.push(await measureLoad(fresh, screen, url, Visit.Return));
    await context.close();
  }

  // From inside the app, starting on the dashboard.
  await throttle(page, testInfo);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: greeting("Adaeze") })).toBeVisible();
  for (const { screen, path: url } of screens.filter((row) => !row.path.startsWith("/e/"))) results.push(await measureInApp(page, screen, url));

  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-${testInfo.project.name}.json`), JSON.stringify(results, null, 2));
  for (const row of results) {
    console.log(`${(isPhone(testInfo) ? "phone" : "desktop").padEnd(8)}${row.visit.padEnd(7)} ${row.screen.padEnd(22)} ${String(row.mainContentMs).padStart(6)} ms  ${row.apiCalls.length} calls  ${Math.round(row.jsBytes / 1024)} KB JS  ${row.duplicates.join(", ")}`);
  }
});
