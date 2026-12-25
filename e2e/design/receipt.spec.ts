import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// Phase 5c: reading a receipt on a phone, a tablet and a desktop, with
// every design check (axe WCAG 2.1 A/AA, "e.g." placeholders, clipped
// figures; on a phone 48 px touch targets and nothing under the FAB). All
// must be 0. Seeded sales are never touched: the run makes its own estate,
// QA buyer and sale, and records nothing (reads only, which record no
// payment). The stack runs the fake AI provider.
//
//   DESIGN_SET=5c DESIGN_SHOTS=after npm run design:shots

const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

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
const designBuyer = async (request: APIRequestContext, project: string) => {
  const call = api(request);
  const today = new Date().toISOString().slice(0, 10);
  const { estate } = await call("post", "/estates", { name: `Design review receipts ${project} ${Date.now().toString(36)}` });
  const { unit } = await call("post", "/units", { estateId: estate.id, label: "R-12", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 1_000_000_000 });
  const name = `QA Design ${letters().replace(/^./, (c) => c.toUpperCase())}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await call("post", "/buyers", { name, phone, source: "referral" });
  const month = new Date();
  month.setUTCMonth(month.getUTCMonth() + 1);
  await call("post", "/sales", {
    buyerId: buyer.id,
    unitId: unit.id,
    saleDate: today,
    firstDueDate: month.toISOString().slice(0, 10),
    terms: { depositType: "fixed", depositMinor: 250_000_000, instalmentCount: 3, instalmentAmountRule: "equal_split" },
  });
  return { id: buyer.id as string, name };
};

const screenshotFile = () => ({
  name: "transfer.png",
  mimeType: "image/png",
  buffer: fs.readFileSync(path.join(WALKTHROUGH.backendPath, "tests/fixtures/receipts/transfer-ngn.png")),
});

test("Receipt reading screens", async ({ page }, testInfo) => {
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];

  await signIn(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });
  const buyer = await designBuyer(page.request, project);

  // 1. The buyer page: "Read a receipt" beside the sales.
  await page.goto(`/buyers/${buyer.id}`);
  const card = page.getByRole("region", { name: "Payment receipt" });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "1-buyer-receipt-card");

  // 2. The record form before a read.
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  const reader = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await expect(reader).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "2-record-form-reader");

  // 3. Pasting a bank alert ("e.g." placeholder).
  await reader.getByRole("button", { name: "Paste a bank alert" }).click();
  await expect(reader.getByLabel("The bank alert")).toBeVisible();
  await shot(page, project, "3-paste-alert");

  // 4. The read: the buyer suggested with reasons, numbers removed, the form filled in.
  await reader
    .getByLabel("The bank alert")
    .fill(`Credit Alert!\nAcct: 0123456789\nAmt: NGN2,500,000.00 CR\nfrom ${buyer.name.toUpperCase()}\nDesc: deposit plot R-12\nRef: QA-DESIGN-${Date.now()}\nDate: 01/12/2026 10:15`);
  await reader.getByRole("button", { name: "Read the alert" }).click();
  await expect(form.getByRole("radio", { name: new RegExp(buyer.name) })).toBeChecked({ timeout: 60_000 });
  await shot(page, project, "4-read-with-matches");

  // 5. A receipt in another currency: a warning, nothing filled in.
  await form.getByRole("button", { name: "Read another receipt" }).click();
  const again = form.getByRole("region", { name: "Read a receipt with Estapath AI" });
  await again.getByRole("button", { name: "Paste a bank alert" }).click();
  await again.getByLabel("The bank alert").fill("Wire transfer received\nAmount: USD 1,500.00\nfrom QA DIASPORA BUYER\nRef: QAWIRE77812\nDate: 01/12/2026");
  await again.getByRole("button", { name: "Read the alert" }).click();
  await expect(form.getByText("This receipt is in another currency.")).toBeVisible({ timeout: 60_000 });
  await shot(page, project, "5-currency-warning");

  // 6. From the buyer page: a screenshot read, the form filled in for this buyer.
  await page.goto(`/buyers/${buyer.id}`);
  await page.getByRole("region", { name: "Payment receipt" }).getByLabel("Read a receipt").setInputFiles(screenshotFile());
  await expect(page).toHaveURL(/\/payments\/new\?buyerId=/, { timeout: 60_000 });
  await expect(page.getByRole("form", { name: "Record a payment" }).getByLabel("Amount (NGN)")).toHaveValue("250000", { timeout: 60_000 });
  await shot(page, project, "6-filled-from-screenshot");

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
