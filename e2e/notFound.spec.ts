import { expect, test } from "@playwright/test";
import { SEEDED, signIn, greeting } from "./helpers";

// P4 Part B1: an address that doesn't exist shows a branded "Page not
// found" inside the app's frame, signed in or not, with a link home. A
// payment or sale address with an unknown id keeps its own message.

const UNKNOWN_ID = "0123456789abcdef01234567";

test("signed out: Page not found in the sign-in frame, with a link home", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByText("This address doesn't lead to a page in Estapath.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Estapath" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("signed in: Page not found inside the app, with the menu and a link home", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  for (const address of ["/no-such-page", "/payments/abc/xyz"]) {
    const response = await page.goto(address);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" }).first()).toBeVisible();
  }
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
});

test("an unknown payment or sale keeps its own message", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await page.goto(`/payments/${UNKNOWN_ID}`);
  await expect(page.getByText("Payment not found.")).toBeVisible();
  await page.goto(`/sales/${UNKNOWN_ID}`);
  await expect(page.getByText("Sale not found.")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toHaveCount(0);
});
