import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";
import { dropReadsAtEnd } from "../helpers";

dropReadsAtEnd(test);

// Doc 10 §8 design C: the six screens whose content comes with the page,
// each in three states, with every design check (axe WCAG 2.1 A/AA, "e.g."
// placeholders, clipped figures; on a phone 48 px touch targets and nothing
// under the FAB). All must be 0.
//   1. skeleton: what is painted before the streamed content arrives (the
//      page's HTML up to its first streamed part, no scripts);
//   2. before-scripts: the streamed content with the scripts not yet run;
//      every control that needs them is disabled (also a check, must be 0);
//   3. streamed: the screen once the scripts run.
// Seeded records are only looked at: the sale and buyer screens use this
// run's own estate, QA buyer and sale; nothing is recorded.
//
//   DESIGN_SET=design-c DESIGN_SHOTS=after npm run design:shots

type Check = "axe" | "touchTargets" | "underFab" | "placeholders" | "clipped" | "enabledBeforeScripts";
const checks: Record<Check, Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {}, enabledBeforeScripts: {} };

const SCRIPTS = "**/_next/static/**/*.js";

const shot = async (page: Page, project: string, name: string, { loaded = true } = {}) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  if (loaded) await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  if (project === "phone") {
    await saveShot(await page.screenshot(), file());
    const fixed = '[data-nav-bar], [data-testid="fab"]';
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await saveShot(await page.screenshot({ fullPage: true }), file("-full"));
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  } else {
    await saveShot(await page.screenshot({ fullPage: true }), file());
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = await clippedFigures(page);
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    checks.underFab[name] = await textUnderFab(page);
  }
};

// Controls that would do nothing without the scripts but aren't disabled.
// Links work as links and stay enabled.
const enabledControls = (page: Page) =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>("button, select, input, textarea"))
      .filter((element) => !(element as HTMLButtonElement).disabled && !element.matches(":disabled"))
      .filter((element) => !element.closest("dialog:not([open]), [hidden]") && element.getBoundingClientRect().width > 0)
      .map((element) => `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute("aria-label") || (element as HTMLInputElement).name || "").trim().slice(0, 30)}"`)
  );

const signIn = async (page: Page) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
};

const api = (request: APIRequestContext) => async (method: "get" | "post", url: string, data?: unknown) => {
  const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, {
    headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }) },
    ...(data !== undefined && { data }),
  });
  expect(res.ok(), `${method.toUpperCase()} ${url}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};

const letters = () => Array.from(crypto.randomBytes(5), (byte) => String.fromCharCode(97 + (byte % 26))).join("");

// This run's own estate, QA buyer and sale: ₦2,500,000 deposit due today.
const designSale = async (request: APIRequestContext, project: string) => {
  const call = api(request);
  const today = new Date().toISOString().slice(0, 10);
  const { estate } = await call("post", "/estates", { name: `Design review C ${project} ${Date.now().toString(36)}` });
  const { unit } = await call("post", "/units", { estateId: estate.id, label: "C-12", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 1_000_000_000 });
  const name = `QA Design ${letters().replace(/^./, (c) => c.toUpperCase())}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await call("post", "/buyers", { name, phone, source: "referral" });
  const month = new Date();
  month.setUTCMonth(month.getUTCMonth() + 1);
  const { sale } = await call("post", "/sales", {
    buyerId: buyer.id,
    unitId: unit.id,
    saleDate: today,
    firstDueDate: month.toISOString().slice(0, 10),
    terms: { depositType: "fixed", depositMinor: 250_000_000, instalmentCount: 3, instalmentAmountRule: "equal_split" },
  });
  return { buyerId: buyer.id as string, saleId: sale.id as string, name };
};

// The page as first painted: its HTML up to the first part the web server
// streams in later (React's hidden <div id="S:…">), with no scripts.
const holdStream = async (page: Page, pathname: string) => {
  let cut = false;
  const matches = (url: URL) => url.pathname === pathname;
  await page.route(
    matches,
    async (route) => {
      if (route.request().resourceType() !== "document") return route.continue();
      const response = await route.fetch();
      const html = await response.text();
      const at = html.search(/<div hidden id="S:/);
      cut = at > 0;
      await route.fulfill({ response, body: at > 0 ? `${html.slice(0, at)}</body></html>` : html });
    }
  );
  return { wasCut: () => cut, stop: () => page.unroute(matches) };
};

test("Design C screens: skeleton, before scripts, streamed", async ({ page }, testInfo) => {
  test.setTimeout(900_000);
  const project = testInfo.project.name;
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });

  await signIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });
  const qa = await designSale(page.request, project);

  const screens: { name: string; path: string; content: (page: Page) => ReturnType<Page["getByRole"]> }[] = [
    { name: "1-dashboard", path: "/dashboard", content: (p) => p.getByRole("link").filter({ hasText: "New buyers this month" }) },
    { name: "2-collections", path: "/collections", content: (p) => p.getByRole("region", { name: "Collections figures" }) },
    { name: "3-buyers", path: "/buyers", content: (p) => p.getByRole("list", { name: "Buyers" }) },
    { name: "4-payments", path: "/payments", content: (p) => p.getByRole("heading", { level: 1, name: "Payments" }) },
    { name: "5-sale", path: `/sales/${qa.saleId}`, content: (p) => p.getByRole("region", { name: "Payments" }) },
    { name: "6-buyer", path: `/buyers/${qa.buyerId}`, content: (p) => p.getByRole("region", { name: "Timeline" }) },
  ];

  for (const screen of screens) {
    // 1. Skeleton.
    await page.route(SCRIPTS, (route) => route.abort());
    const held = await holdStream(page, screen.path);
    await page.goto(screen.path);
    expect(held.wasCut(), `${screen.name}: the page streams its content`).toBe(true);
    await expect(page.getByTestId("skeleton").filter({ visible: true }).first()).toBeVisible();
    await shot(page, project, `${screen.name}-skeleton`, { loaded: false });
    await held.stop();

    // 2. Before scripts: the streamed content, the controls disabled.
    await page.goto(screen.path);
    await expect(screen.content(page).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    await shot(page, project, `${screen.name}-before-scripts`);
    checks.enabledBeforeScripts[screen.name] = await enabledControls(page);
    await page.unroute(SCRIPTS);

    // 3. Streamed, with the scripts run.
    await page.goto(screen.path);
    await expect(screen.content(page).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
    await shot(page, project, `${screen.name}-streamed`);
  }

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
