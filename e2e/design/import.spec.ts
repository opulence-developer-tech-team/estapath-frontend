import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { cleanSheet, ledgerPhoto, messySheet } from "../importFiles";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// 11 December and phase 5b: house details and the import screens on a phone,
// a tablet and a desktop, with every design check (axe WCAG 2.1 A/AA, "e.g."
// placeholders, clipped figures; on a phone 48 px touch targets and nothing
// under the FAB). All must be 0. Everything is on this run's own "QA Import
// Gardens design …" estates (removed by the walkthrough reset with the
// imports and their buyers); the one confirmed import is undone. The stack
// runs the fake AI provider.
//
//   WALKTHROUGH_MODE=production DESIGN_SET=5b DESIGN_SHOTS=after npm run design:shots

const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };
// Each size's own phones (the walkthrough uses 0803 112 and 113).
const TAGS: Record<string, string> = { phone: "114", tablet: "115", desktop: "116" };

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
};

const shot = async (page: Page, project: string, name: string) => {
  await settle(page);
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

const api = (request: APIRequestContext) => {
  const call = async (method: "get" | "post", url: string, data?: unknown) => {
    const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }) }, ...(data !== undefined && { data }) });
    expect(res.ok(), `${method.toUpperCase()} ${url}: ${res.status()}`).toBe(true);
    return (await res.json()).data;
  };
  return { get: (url: string) => call("get", url), post: (url: string, data?: unknown) => call("post", url, data ?? {}) };
};

// A QA estate with the two plans of 09 §11 and plots A1 and A2.
const importEstate = async (request: APIRequestContext, name: string) => {
  const owner = api(request);
  const { estate } = await owner.post("/estates", { name, location: { region: "Lagos", city: "Epe", area: "Itoikin" } });
  for (const plan of [
    { name: "Outright", depositBasisPoints: 10_000, instalmentCount: 0 },
    { name: "6 months", depositBasisPoints: 4_000, instalmentCount: 6 },
  ]) {
    await owner.post("/payment-plans", { estateId: estate.id, depositType: "percent", instalmentAmountRule: "equal_split", ...plan });
  }
  for (const [label, naira] of [["A1", 10_000_000], ["A2", 12_000_000]] as const) {
    await owner.post("/units", { estateId: estate.id, label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: naira * 100 });
  }
  return estate.id as string;
};

const visible = (page: Page) => ({
  button: (name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first(),
  heading: (name: string) => page.getByRole("heading", { name, exact: true }).filter({ visible: true }).first(),
  region: (name: RegExp) => page.getByRole("region", { name }).filter({ visible: true }).first(),
});

const undo = async (page: Page, reason: string) => {
  await page.getByLabel("Why are you undoing it?").fill(reason);
  await visible(page).button("Undo the import").click();
  await expect(visible(page).heading("Undone")).toBeVisible({ timeout: 300_000 });
};

test("House details and import screens", async ({ page }, testInfo) => {
  test.setTimeout(30 * 60_000);
  const project = testInfo.project.name;
  const run = `${project} ${Date.now().toString(36)}`;
  const see = visible(page);
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];

  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });

  // 1–2. A house's details in the unit form, then on the list.
  const houseEstate = await importEstate(page.request, `QA Import Gardens design ${run}`);
  await page.goto(`/estates/${houseEstate}`);
  await see.button("Add unit").click();
  const add = page.getByRole("form", { name: "Add a plot or unit" }).filter({ visible: true });
  await add.getByLabel("Plot or unit number").fill("H-1");
  await add.getByLabel("Type").selectOption({ label: "House" });
  await add.getByLabel("Size", { exact: true }).fill("450");
  await add.getByLabel("Price (NGN)").fill("85000000");
  await add.getByLabel("Bedrooms").fill("4");
  await add.getByLabel("Bathrooms").fill("5");
  await add.getByLabel("House type").selectOption({ label: "Terrace" });
  await add.getByLabel("Finishing").selectOption({ label: "Fully finished" });
  await add.getByLabel("Off-plan (not built yet)").check();
  await add.getByLabel("Expected completion").fill("2027-06-30");
  await shot(page, project, "1-unit-form-house-details");
  await add.getByRole("button", { name: "Add unit" }).click();
  await expect(page.getByText("4 bed · 5 bath · Terrace · Fully finished · Off-plan, ready 30 Jun 2027").filter({ visible: true }).first()).toBeVisible();
  // On the desktop table (from 1280 px) the house's row lines up with the
  // others and its actions stay inside the table (13 December: its details
  // pushed the columns out and cut the actions off).
  const table = await page.evaluate(() => {
    const groups = Array.from(document.querySelectorAll<HTMLElement>("[role=group][id^=unit-actions-]")).filter((group) => group.getBoundingClientRect().width > 0);
    const rows = groups.map((group) => group.closest("li")).filter((row): row is HTMLLIElement => row !== null && getComputedStyle(row).display === "grid");
    if (rows.length < 2) return [];
    const list = rows[0].parentElement!.getBoundingClientRect();
    const starts = rows.map((row) => Array.from(row.children).slice(0, 5).map((cell) => Math.round(cell.getBoundingClientRect().left)).join(","));
    return [
      ...(new Set(starts).size > 1 ? [`columns differ between rows: ${[...new Set(starts)].join(" | ")}`] : []),
      ...groups.filter((group) => group.getBoundingClientRect().right > list.right - 8).map((group) => `actions reach the table edge: ${group.getAttribute("aria-label")}`),
    ];
  });
  expect(table, table.join("\n")).toEqual([]);
  await shot(page, project, "2-units-house-summary");

  // 3. Upload, from the estate.
  const messyEstate = await importEstate(page.request, `QA Import Gardens design messy ${run}`);
  await page.goto(`/imports/new?estateId=${messyEstate}`);
  await page.getByLabel("Spreadsheet", { exact: true }).setInputFiles(messySheet(testInfo.outputPath("messy"), TAGS[project]));
  await shot(page, project, "3-import-upload");

  // 4. The columns of both tables.
  await see.button("Upload and read").click();
  await expect(see.heading("Which column is which?")).toBeVisible({ timeout: 120_000 });
  await shot(page, project, "4-import-mapping");

  // 5. Review: what needs a person and what to check, open.
  await see.button("Save and read the rows").click();
  await expect(see.heading("Review the rows")).toBeVisible({ timeout: 120_000 });
  for (const title of [/^Needs you/, /^Check these/]) {
    const show = see.region(title).getByRole("button", { name: /^Show \d+ rows?$/ });
    if (await show.count()) await show.click();
  }
  await shot(page, project, "5-import-review");

  // 6. A row being corrected ("??" → 1,200,000).
  const row = see.region(/^Needs you/).getByRole("article").filter({ hasText: "The amount couldn't be read" }).first();
  await row.getByRole("button", { name: "Edit" }).click();
  await row.getByLabel("Payment amount").fill("1,200,000");
  await shot(page, project, "6-import-row-edit");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("The amount couldn't be read").filter({ visible: true })).toHaveCount(0, { timeout: 60_000 });

  // 7. The totals, before anything is saved.
  await page.getByRole("checkbox", { name: /Mark all payments as verified/ }).filter({ visible: true }).first().check();
  await see.button("Check the totals").click();
  await expect(see.heading("Check the totals")).toBeVisible({ timeout: 180_000 });
  await shot(page, project, "7-import-totals");

  // 8. Done, with undo.
  await see.button("Confirm and import").click();
  await expect(see.heading("Imported")).toBeVisible({ timeout: 300_000 });
  await expect(page.getByText(/^You can undo the whole import until /)).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "8-import-done");

  // 9. Undone.
  await undo(page, "Design review: undone");
  await shot(page, project, "9-import-undone");

  // 10. A ledger photo's rows, each beside its line of the page.
  const photoEstate = await importEstate(page.request, `QA Import Gardens design page ${run}`);
  await page.goto(`/imports/new?estateId=${photoEstate}`);
  await page.getByLabel("Photos of a ledger book").check();
  await page.getByLabel("Ledger photos").setInputFiles(ledgerPhoto(WALKTHROUGH.backendPath).file);
  await see.button("Upload and read").click();
  const anyway = see.button("Read anyway");
  await expect(see.heading("Review the rows").or(anyway)).toBeVisible({ timeout: 300_000 });
  if (await anyway.count()) await anyway.click();
  await expect(see.heading("Review the rows")).toBeVisible({ timeout: 300_000 });
  const needs = see.region(/^Needs you/);
  const show = needs.getByRole("button", { name: /^Show \d+ rows?$/ });
  if (await show.count()) await show.click();
  await expect(needs.getByRole("img", { name: /^The line of the ledger page for / }).first()).toBeVisible({ timeout: 120_000 });
  await expect(needs.getByRole("img", { name: /^The line of the ledger page for / }).first()).toHaveJSProperty("complete", true);
  await shot(page, project, "10-import-photo-review");
  // The same page is uploaded by the next screen size; an open import of it
  // would refuse that ("already being imported"), so this one is abandoned.
  await api(page.request).post(`/imports/${new URL(page.url()).pathname.split("/imports/")[1]}/abandon`, {});

  // 11. The list of imports.
  await page.goto("/imports");
  await expect(page.getByRole("list", { name: "Imports" }).filter({ visible: true }).locator("li").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "11-imports-list");

  // The clean sheet's mapping too (one table). It is abandoned after its shot,
  // so the shots can be taken again without a walkthrough reset in between.
  const cleanEstate = await importEstate(page.request, `QA Import Gardens design clean ${run}`);
  await page.goto(`/imports/new?estateId=${cleanEstate}`);
  await page.getByLabel("Spreadsheet", { exact: true }).setInputFiles(cleanSheet(`0809 ${TAGS[project]}`));
  await see.button("Upload and read").click();
  await expect(see.heading("Which column is which?")).toBeVisible({ timeout: 120_000 });
  await shot(page, project, "12-import-mapping-clean");
  await api(page.request).post(`/imports/${new URL(page.url()).pathname.split("/imports/")[1]}/abandon`, {});

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
