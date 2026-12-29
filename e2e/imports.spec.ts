import crypto from "crypto";
import fs from "fs";
import path from "path";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, SEEDED, greeting, signIn } from "./helpers";

dropReadsAtEnd(test);

// Phase 5b on a phone: importing the clean sample ledger into a QA estate
// (its own, with the two plans of 09 §11 and plots A1 and A2), through
// map → review → check totals → confirm, then undoing it. A rep can't
// import. Phones in each run's copy of the file are unique, so nothing
// matches an earlier run's buyers.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const FIXTURES = path.join(__dirname, "fixtures/import");

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// "QA Import Gardens <run>", its plans and its first two plots, through the API.
const qaEstate = async (page: Page) => {
  const run = crypto.randomBytes(3).toString("hex");
  const estate = await page.request.post(api("/estates"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { name: `QA Import Gardens ${run}` } });
  expect(estate.status()).toBe(201);
  const estateId = (await estate.json()).data.estate.id as string;
  for (const plan of [
    { name: "Outright", depositBasisPoints: 10_000, instalmentCount: 0 },
    { name: "6 months", depositBasisPoints: 4_000, instalmentCount: 6 },
  ]) {
    const res = await page.request.post(api("/payment-plans"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { estateId, depositType: "percent", instalmentAmountRule: "equal_split", ...plan } });
    expect(res.status()).toBe(201);
  }
  for (const [label, naira] of [["A1", 10_000_000], ["A2", 12_000_000]] as const) {
    const res = await page.request.post(api("/units"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { estateId, label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: naira * 100 } });
    expect(res.status()).toBe(201);
  }
  return { estateId, name: `QA Import Gardens ${run}` };
};

// The clean sample with this run's own phone numbers and receipt
// references. The phone prefix alone has 900 values, and the API refuses a
// sheet whose content matches an earlier upload (409), so two uploads in one
// run could draw the same prefix and the second would open the first's
// import (seen 24 December). The references make each upload's content its own.
const cleanSheet = () => {
  const prefix = `0809 ${String(Math.floor(Math.random() * 900) + 100)}`;
  const tag = `${Date.now().toString(36)}${crypto.randomUUID().slice(0, 6)}`.toUpperCase();
  const text = fs.readFileSync(path.join(FIXTURES, "ledger-clean.csv"), "utf8").replaceAll("0803 111", prefix).replaceAll("RCT-", `RCT-${tag}-`);
  return { name: "ledger-clean.csv", mimeType: "text/csv", buffer: Buffer.from(text) };
};

const totalsRow = (page: Page, label: string) => page.getByRole("row", { name: new RegExp(`^${label}`) });

test("the owner imports the clean ledger, checks the totals, confirms and undoes it", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const estate = await qaEstate(page);

  // Upload, with the estate pre-filled from the address.
  await page.goto(`/imports/new?estateId=${estate.estateId}`);
  await expect(page.getByRole("navigation", { name: "Import steps" })).toContainText("Step 1 of 5: Upload");
  await expect(page.getByLabel("Estate")).toHaveValue(estate.estateId);
  await expect(page.getByText("Day first (05/07/2026 is 5 July)")).toBeVisible();
  await expect(page.getByText("We erase the original files 30 days after the import ends, so keep your own copy.")).toBeVisible();
  await page.getByLabel("Spreadsheet", { exact: true }).setInputFiles(cleanSheet());
  await page.getByRole("button", { name: "Upload and read" }).click();
  await expect(page).toHaveURL(/\/imports\/[a-f0-9]{24}$/);

  // Map: Estapath AI's proposal (the fake provider in tests), accepted.
  await expect(page.getByRole("heading", { name: "Which column is which?" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByLabel('Column H "Amount"')).toHaveValue("payment_amount");
  await page.getByRole("button", { name: "Save and read the rows" }).click();

  // Review: all 19 rows ready; nothing verified yet (D1).
  await expect(page.getByRole("heading", { name: "Review the rows" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("19 rows to import, 0 skipped.")).toBeVisible();
  const verifyAll = page.getByRole("checkbox", { name: /Mark all payments as verified/ });
  await expect(verifyAll).not.toBeChecked();
  await verifyAll.check();
  await expect(verifyAll).toBeChecked();
  await page.getByRole("button", { name: "Check the totals" }).click();

  // The dry run's totals (09 §11.1), nothing saved yet.
  await expect(page.getByRole("heading", { name: "Check the totals" })).toBeVisible({ timeout: 60_000 });
  await expect(totalsRow(page, "Total price")).toContainText("₦79,000,000");
  await expect(totalsRow(page, "Paid")).toContainText("₦59,900,000");
  await expect(totalsRow(page, "Balance")).toContainText("₦19,100,000");
  await expect(totalsRow(page, "Overdue today")).toContainText("₦19,100,000");
  const buyers = await page.request.get(api(`/buyers?search=${encodeURIComponent("Dupe Martins")}`));
  expect((await buyers.json()).data.buyers).toEqual([]);

  // Confirm, with the totals in words.
  await expect(page.getByText(/^Import 7 buyers, 7 sales and 18 payments \(18 marked verified\): ₦59,900,000 paid, ₦19,100,000 balance\.$/)).toBeVisible();
  await page.getByRole("button", { name: "Confirm and import" }).click();
  await expect(page.getByRole("heading", { name: "Imported", exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("7 buyers added, 0 matched, 7 sales and 18 payments imported.")).toBeVisible();
  await expect(page.getByText(/^You can undo the whole import until /)).toBeVisible();
  const importPath = new URL(page.url()).pathname;

  // A buyer's sale: the hand-calculated figures, and each payment says it was imported (09 §12 step 4).
  const dupe = (await (await page.request.get(api(`/buyers?search=${encodeURIComponent("Dupe Martins")}`))).json()).data.buyers[0];
  const sale = (await (await page.request.get(api(`/sales?buyerId=${dupe.id}`))).json()).data.sales[0];
  await page.goto(`/sales/${sale.id}`);
  const figures = page.getByRole("region", { name: "Where it stands" });
  await expect(figures).toContainText("₦9,500,000");
  await expect(figures).toContainText("₦5,500,000");
  await expect(page.getByRole("region", { name: "Payments" }).getByText(/^Imported \(IMP-\d{4}\) · /).first()).toBeVisible();
  await page.goto(importPath);

  // Undo, with a reason.
  await page.getByLabel("Why are you undoing it?").fill("Imported into the wrong estate");
  await page.getByRole("button", { name: "Undo the import" }).click();
  await expect(page.getByRole("heading", { name: "Undone" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/: Imported into the wrong estate$/)).toBeVisible();
});

test("the same file twice is refused, pointing to the first import", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const estate = await qaEstate(page);
  const sheet = cleanSheet();
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto(`/imports/new?estateId=${estate.estateId}`);
    await page.getByLabel("Spreadsheet", { exact: true }).setInputFiles(sheet);
    await page.getByRole("button", { name: "Upload and read" }).click();
  }
  await expect(page.getByText(/^This file is already being imported as IMP-\d{4}\. Open that import instead\.$/)).toBeVisible();
  await page.getByRole("link", { name: "Open that import" }).click();
  await expect(page).toHaveURL(/\/imports\/[a-f0-9]{24}$/);
});

test("a sales rep isn't offered imports and can't open them", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await page.goto("/imports");
  await expect(page.getByText("You do not have access to this.")).toBeVisible();
  expect((await page.request.get(api("/imports"))).status()).toBe(403);
});

// Walkthrough bug (11 December): "Check the totals" pressed while the
// "Mark all verified" tick was still saving checked the rows as they were;
// the answer was dropped and the screen went back to the review, saying
// nothing. The check now waits for the tick to be saved.
test("Check the totals waits for a tick that is still saving", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const estate = await qaEstate(page);
  await page.goto(`/imports/new?estateId=${estate.estateId}`);
  await page.getByLabel("Spreadsheet", { exact: true }).setInputFiles(cleanSheet());
  await page.getByRole("button", { name: "Upload and read" }).click();
  await expect(page.getByRole("heading", { name: "Which column is which?" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Save and read the rows" }).click();
  await expect(page.getByRole("heading", { name: "Review the rows" })).toBeVisible({ timeout: 30_000 });
  // A slow connection: the tick takes three seconds to be saved.
  await page.route("**/api/v1/imports/*/rows/bulk", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    await route.continue().catch(() => undefined);
  });
  await page.getByRole("checkbox", { name: /Mark all payments as verified/ }).check();
  await page.getByRole("button", { name: "Check the totals" }).click();
  await expect(page.getByRole("heading", { name: "Check the totals" })).toBeVisible({ timeout: 60_000 });
  await expect(totalsRow(page, "Paid")).toContainText("₦59,900,000");
  await expect(page.getByText(/\(18 marked verified\)/)).toBeVisible();
});

// A2 (14 December 2026): checks that fail on a slow line don't stop the
// import page. It says "Reconnecting…", waits longer each time, and catches
// up on the next answer.
test("the import page keeps checking through failed checks and says Reconnecting…", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  const estate = await qaEstate(page);
  const uploaded = await page.request.post(api("/imports"), {
    params: { estateId: estate.estateId, kind: "sheet", name: "ledger-clean.csv" },
    headers: { "Content-Type": "application/octet-stream", "Idempotency-Key": crypto.randomUUID() },
    data: cleanSheet().buffer,
  });
  expect(uploaded.status()).toBe(201);
  const id = (await uploaded.json()).data.batch.id as string;

  // The first read says Estapath is still working; the next two checks get
  // no answer; then the real import comes through.
  let reads = 0;
  await page.route(api(`/imports/${id}`), async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    reads += 1;
    if (reads === 1) {
      const response = await route.fetch();
      const body = await response.json();
      body.data.batch.working = { kind: "read", state: "running" };
      const headers = Object.fromEntries(Object.entries(response.headers()).filter(([name]) => name !== "content-length"));
      return route.fulfill({ status: 200, headers, body: JSON.stringify(body) });
    }
    if (reads <= 3) return route.abort("connectionreset");
    return route.fallback();
  });

  await page.goto(`/imports/${id}`);
  await expect(page.getByText(/^Reconnecting…/)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/^Reconnecting…/)).toBeHidden({ timeout: 15_000 });
  expect(reads).toBeGreaterThanOrEqual(4);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(estate.name);
});
