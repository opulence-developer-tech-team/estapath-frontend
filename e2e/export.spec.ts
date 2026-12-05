import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting } from "./helpers";

// P3-S6: an Owner/Admin downloads the buyers on screen as a CSV file; a
// rep without Export data sees no button (and the API refuses them).

test("an owner exports all buyers, then only one stage, as CSV", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const name = `=Export Buyer ${Date.now()}`;
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  await page.goto("/buyers");
  const all = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const file = await all;
  expect(file.suggestedFilename()).toMatch(/^buyers-\d{4}-\d{2}-\d{2}\.csv$/);
  const text = await readFile((await file.path())!, "utf8");
  expect(text.startsWith("﻿Name,Phone,Stage,Source,Campaign,Assigned to")).toBe(true);
  // The leading "=" is escaped so a spreadsheet shows it as text.
  expect(text).toContain(`'${name},`);

  // A stage chip narrows the file to what is on screen.
  await page.getByRole("group", { name: "Show buyers" }).getByRole("button", { name: /^Enquiry/ }).click();
  const some = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export these" }).click();
  const filtered = await readFile((await (await some).path())!, "utf8");
  const stages = filtered
    .trim()
    .split("\r\n")
    .slice(1)
    .map((line) => line.split(",")[2]);
  expect(stages.length).toBeGreaterThan(0);
  expect(new Set(stages)).toEqual(new Set(["Enquiry"]));
});

test("a rep without Export data has no export button and the API refuses them", async ({ page }) => {
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await page.goto("/buyers");
  await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Export/ })).toHaveCount(0);
  const status = await page.evaluate(async (api) => (await fetch(`${api}/api/v1/exports/buyers`, { credentials: "include" })).status, E2E.apiUrl);
  expect(status).toBe(403);
});
