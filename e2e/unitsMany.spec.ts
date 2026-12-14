import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting } from "./helpers";

// P2-FIX: an estate with 300 plots stays usable on a phone. The plots are
// added through the API first; the page must show all of them quickly, and
// the search must find C-147.

const UNITS = 300;
const LOAD_BUDGET_MS = 4_000;

const api = (path: string) => `${E2E.apiUrl}/api/v1${path}`;
const units = (page: Page) => page.getByRole("list", { name: "Units" }).filter({ visible: true });
const search = (page: Page) => page.getByLabel("Search by plot number").filter({ visible: true });

test("300 plots: the list loads quickly, search finds C-147, and tapping it opens its actions", async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();

  // Seed: one estate with C-1 … C-300 (the page's cookies sign these in).
  const created = await page.request.post(api("/estates"), {
    headers: { "Idempotency-Key": crypto.randomUUID() },
    data: { name: `Cedar Heights ${Date.now()}`, location: { region: "Lagos", city: "Epe", area: "Itoikin" } },
  });
  expect(created.status()).toBe(201);
  const estateId = (await created.json()).data.estate.id as string;

  const labels = Array.from({ length: UNITS }, (_, index) => `C-${index + 1}`);
  for (let start = 0; start < labels.length; start += 20) {
    const batch = labels.slice(start, start + 20).map((label, offset) =>
      page.request.post(api("/units"), {
        headers: { "Idempotency-Key": crypto.randomUUID() },
        data: {
          estateId,
          label,
          type: "plot",
          size: { value: 450, unit: "sqm" },
          priceMinor: (12_000_000 + (start + offset) * 10_000) * 100,
        },
      })
    );
    for (const res of await Promise.all(batch)) expect(res.status()).toBe(201);
  }

  // Load time: from opening the estate to all 300 rows on screen.
  const started = Date.now();
  await page.goto(`/estates/${estateId}`);
  await expect(units(page).locator("li")).toHaveCount(UNITS, { timeout: 30_000 });
  const loadMs = Date.now() - started;
  testInfo.annotations.push({ type: "load time", description: `${UNITS} units shown in ${loadMs} ms` });
  console.log(`${UNITS} units shown in ${loadMs} ms`);
  expect(loadMs).toBeLessThan(LOAD_BUDGET_MS);

  // Plot order, not text order: C-2 comes before C-10.
  await expect(units(page).locator("li").nth(1)).toContainText("C-2");
  await expect(page.getByRole("group", { name: "Show units" }).getByRole("button", { name: /^All \d/ })).toHaveText(/300/);

  // Search: above the filters, any case or punctuation.
  await search(page).fill("C-147");
  await expect(units(page).locator("li")).toHaveCount(1);
  const row = units(page).locator("li").first();
  await expect(row).toContainText("C-147");
  await expect(row).toContainText("Plot · 450 m²");
  await expect(row).toContainText("Available");
  await expect(page.getByRole("group", { name: "Show units" }).getByRole("button", { name: /^All \d/ })).toHaveText(/1/);

  await search(page).fill("c147");
  await expect(units(page).locator("li")).toHaveCount(1);
  await search(page).fill("C-14");
  // C-14 and C-140 … C-149.
  await expect(units(page).locator("li")).toHaveCount(11);

  // Tapping a row opens its actions; Reserve, then Remove (confirmed).
  await search(page).fill("C-147");
  await expect(units(page).getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await row.locator("button[aria-expanded]").click();
  const actions = page.getByRole("group", { name: "Actions for C-147" });
  await expect(actions.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await actions.getByRole("button", { name: "Reserve", exact: true }).click();
  await expect(row).toContainText("Reserved");
  await expect(actions.getByRole("button", { name: "Make available", exact: true })).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await actions.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(units(page)).toHaveCount(0);
  await expect(page.getByText("No plot or unit matches “C-147”.")).toBeVisible();

  await search(page).fill("");
  await expect(units(page).locator("li")).toHaveCount(UNITS - 1);
});
