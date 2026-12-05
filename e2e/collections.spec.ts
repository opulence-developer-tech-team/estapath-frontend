import { readFile } from "fs/promises";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting } from "./helpers";

// P4-S4 on a phone: a QA buyer's sale, sold two months ago, shows on the
// collections page and in the dashboard's Needs attention; it opens the
// sale. A payment waiting to be verified that covers what is overdue takes
// it off the list (Q39). The payments and sales files download. A rep
// without Export data sees collections for their own buyers, no downloads.
// Every scenario makes its own QA buyer and sale (never a seeded one).

const card = (page: Page, title: string) => page.getByRole("region", { name: title });
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// The first of the month, some months back, in Lagos time.
const firstOfMonth = (back: number) => {
  const [year, month] = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit" }).format(new Date()).split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 - back, 1));
  return date.toISOString().slice(0, 10);
};

// A QA buyer with a sale on Palm Grove's 12-month plan, sold two months ago:
// the deposit and at least one instalment are overdue.
const overdueSale = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await card(page, "Stage").getByRole("link", { name: "Record a sale" }).click();
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unit = form.getByLabel("Unit", { exact: true });
  await expect(unit.locator("option")).not.toHaveCount(1);
  await unit.selectOption({ index: 1 });
  await form.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await form.getByLabel("Sale date").fill(firstOfMonth(2));
  await form.getByLabel("First instalment due").fill(firstOfMonth(1));
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  return new URL(page.url()).pathname;
};

test("an overdue QA sale is on the collections page and the dashboard; a covering payment takes it off", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Collect ${Date.now()}`;
  const salePath = await overdueSale(page, name);

  // The dashboard: the Collections key number and Overdue instalments.
  await page.goto("/dashboard");
  await expect(page.getByRole("link", { name: /Collected this month/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Overdue instalments/ })).toBeVisible();

  // The collections page: the figures and the overdue row, which opens the sale.
  await page.getByRole("navigation").getByRole("link", { name: "Collections", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Collections" })).toBeVisible();
  const figures = page.getByRole("region", { name: "Collections figures" });
  for (const label of ["Collected this month", "Overdue", "Due in the next 7 days", "Due in the next 30 days"]) {
    await expect(figures.getByText(label, { exact: true })).toBeVisible();
  }
  const list = page.getByRole("list", { name: /Overdue buyers/ });
  const row = list.getByRole("link", { name: new RegExp(name) });
  await expect(row).toBeVisible();
  await expect(row.getByText(/days? overdue$/)).toBeVisible();
  await expect(row).toContainText("Palm Grove Estate");
  const amount = (await row.getByText(/^₦[\d,]+$/).innerText()).replace(/[^\d]/g, "");
  expect(Number(amount)).toBeGreaterThan(0);
  await row.click();
  await expect(page).toHaveURL(new RegExp(`${salePath}$`));

  // A payment waiting to be verified for the whole overdue amount covers it.
  await card(page, "Payments").getByRole("link", { name: "Record a payment" }).click();
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Amount (NGN)").fill(amount);
  await form.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await page.goto("/collections");
  await expect(page.getByRole("heading", { level: 1, name: "Collections" })).toBeVisible();
  await expect(figures.getByText(/^Not counted: .* covered by payments waiting to be verified$/)).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(0);
});

test("the Owner/Admin downloads payments and sales with balances", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  await page.goto("/collections");
  const payments = page.waitForEvent("download");
  await page.getByRole("button", { name: "Payments (CSV)" }).click();
  const paymentsFile = await payments;
  expect(paymentsFile.suggestedFilename()).toMatch(/^payments-\d{4}-\d{2}-\d{2}\.csv$/);
  expect((await readFile((await paymentsFile.path())!, "utf8")).startsWith("﻿Paid on,Amount,Currency,Status,Method")).toBe(true);

  const sales = page.waitForEvent("download");
  await page.getByRole("button", { name: "Sales with balances (CSV)" }).click();
  const salesFile = await sales;
  expect(salesFile.suggestedFilename()).toMatch(/^sales-\d{4}-\d{2}-\d{2}\.csv$/);
  expect((await readFile((await salesFile.path())!, "utf8")).startsWith("﻿Buyer,Phone,Unit,Estate,Assigned to")).toBe(true);
});

test("a rep without Export data sees their own collections and no downloads; the API refuses the files", async ({ page }) => {
  await signedIn(page, "rep2@example.com");
  await page.getByRole("navigation").getByRole("link", { name: "Collections", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Collections" })).toBeVisible();
  await expect(page.getByText(/for your buyers\.$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Payments (CSV)" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Download" })).toHaveCount(0);
  for (const kind of ["payments", "sales"]) {
    expect((await page.request.get(`${E2E.apiUrl}/api/v1/exports/${kind}`)).status(), kind).toBe(403);
  }
});
