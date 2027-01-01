import fs from "node:fs";
import path from "node:path";
import { expect, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { noChecks, shotOf } from "./shot";
import { holdLinks, lagosAt, letters, messageBox, openRow, openToday, qaRecords, readApi, rowOf, sheet, shown, worded } from "../walkthrough/today";
import { apiAs, NEW_PASSWORD, nextEmail, SEEDED, seedPassword, skipTour } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Today's row after a no-show, which changed after Phase 7's shots were
// taken (frontend e6dd883): the new message on its way, not come, and ready;
// and the moment its words change, when Send and Copy are off (28 December).
//
//   DESIGN_SET=7/today-row DESIGN_SHOTS=after npm run design:shots

const checks = noChecks();
const shot = shotOf(checks);
const button = (scope: Page | ReturnType<typeof sheet>, name: string) => scope.getByRole("button", { name, exact: true }).filter(shown).first();
const AFTER_NO_SHOW = /\/daily-list\/buyers\/.+purpose=after_no_show/;

test("Today's row after a no-show", async ({ browser }, testInfo) => {
  test.setTimeout(10 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const personOf = async () => {
    const context = await browser.newContext({ viewport, isMobile, hasTouch, deviceScaleFactor, baseURL: WALKTHROUGH.appUrl });
    await holdLinks(context);
    return { context, page: await context.newPage() };
  };
  const owner = await personOf();
  await owner.page.goto("/sign-in");
  await owner.page.getByLabel("Email").fill(SEEDED.owner);
  await owner.page.getByRole("button", { name: "Continue" }).click();
  await owner.page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await owner.page.getByRole("button", { name: "Sign in" }).click();
  await expect(owner.page).toHaveURL(/\/dashboard/, { timeout: 60_000 });

  const { context, page } = await personOf();
  const email = `qa+row-${project}-${letters().toLowerCase()}@example.com`;
  expect((await apiAs(owner).write("post", "/invitations", { email, role: "sales_rep", firstName: "Temi" })).status()).toBe(201);
  await page.goto((await nextEmail(email, 0)).link!);
  await page.getByLabel("Last name").fill(letters());
  await page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirm password").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Join team" }).click();
  await expect(page).toHaveURL(/\/today$/, { timeout: 60_000 });
  await skipTour(page);

  const { user } = await readApi(context.request, "/auth/me");
  const make = qaRecords(owner.context.request, user.id);
  await make.estate(`row ${project} ${letters()}`, 1);
  const first = await make.visit("Halima", lagosAt(-1, "10:00"));
  const second = await make.buyer("Musa", make.due(-1));
  const noShow = async (name: string) => {
    await openRow(page, name);
    await button(page, "How did it go?").click();
    await button(sheet(page), "No-show").click();
    await expect(sheet(page)).toHaveCount(0);
  };

  // ── On its way ──
  let letGo = () => {};
  const waiting = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(AFTER_NO_SHOW, async (route) => {
    await waiting;
    await route.abort().catch(() => undefined);
  });
  await openToday(page);
  await noShow(first.name);
  await expect(button(page, "Not now")).toBeVisible();
  await expect(messageBox(page, first.name)).toHaveCount(0);
  // The held request keeps the network busy: `shot` would wait for it.
  const idle = page.waitForLoadState.bind(page);
  page.waitForLoadState = async () => {};
  await shot(page, project, "1-waiting");
  page.waitForLoadState = idle;

  // ── It didn't come ──
  letGo();
  await expect(button(page, "Check again")).toBeVisible();
  await shot(page, project, "2-failed");

  // ── Ready ──
  await page.unroute(AFTER_NO_SHOW);
  await button(page, "Check again").click();
  await expect(messageBox(page, first.name)).toBeVisible();
  await worded(page);
  await shot(page, project, "3-ready");

  // ── The words have just changed: Send and Copy are off for 0.6 s, held
  // still here for the picture.
  await page.addInitScript(() => {
    const real = window.setTimeout.bind(window);
    window.setTimeout = ((run: () => void, ms?: number, ...rest: unknown[]) => real(run, ms === 600 ? 120_000 : ms, ...rest)) as typeof window.setTimeout;
  });
  await openToday(page);
  await expect(rowOf(page, second.name)).toBeVisible();
  const closed = rowOf(page, second.name).getByRole("button", { expanded: false }).first();
  if (await closed.count()) await closed.click();
  await expect(button(page, "Copy the words")).toBeDisabled();
  await expect(rowOf(page, second.name).getByRole("link", { name: "Send in WhatsApp" })).toBeDisabled();
  await shot(page, project, "4-words-just-changed");

  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const found = Object.fromEntries(Object.entries(checks).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(checks).map((check) => [check, {}])));
});
