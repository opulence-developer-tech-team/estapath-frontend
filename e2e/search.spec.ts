import { expect, Page, test } from "@playwright/test";
import { dropReadsAtEnd, SEEDED, signIn } from "./helpers";

dropReadsAtEnd(test);

// UI-M F: one search in the header (a full-screen search on phones) finds
// buyers, sales and payments, scoped like each list; only the latest
// request's answer is shown.

const results = (page: Page) => page.getByRole("search").filter({ visible: true });
const openPhoneSearch = async (page: Page) => {
  await page.getByRole("button", { name: "Search buyers, sales and payments" }).click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  await expect(dialog.getByRole("searchbox", { name: "Search" })).toBeFocused();
  return dialog;
};

test("on a phone, the search icon opens a full-screen search that finds buyers, sales and payments", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  const dialog = await openPhoneSearch(page);
  await expect(dialog.getByRole("searchbox")).toHaveAttribute("placeholder", /^e\.g\. /);
  await dialog.getByRole("searchbox").fill("Bola Adebayo");
  await expect(dialog.getByRole("region", { name: "Buyers" }).getByRole("link", { name: /Bola Adebayo/ })).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Sales" }).getByRole("link", { name: /A-9/ })).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Payments" }).getByRole("link", { name: /SEED-ONTIME-1/ })).toContainText("₦4,500,000");

  await dialog.getByRole("region", { name: "Sales" }).getByRole("link", { name: /A-9/ }).click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  await expect(page.getByRole("dialog", { name: "Search" })).toBeHidden();

  // Escape closes it at once, even with text typed, and focus goes back
  // to the icon.
  await (await openPhoneSearch(page)).getByRole("searchbox").fill("Bola");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Search" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Search buyers, sales and payments" })).toBeFocused();
});

test("on a desktop, the header search works from the keyboard alone", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await signIn(page, SEEDED.owner);
  const box = results(page).getByRole("searchbox", { name: "Search" });
  // The box is disabled until the page's scripts have run, and focus()
  // doesn't wait for that: text typed before then goes nowhere.
  await expect(box).toBeEnabled();
  await box.focus();
  await expect(box).toBeFocused();
  await page.keyboard.type("SEED-PART");
  const payment = results(page).getByRole("link", { name: /SEED-PART-1/ });
  await expect(payment).toBeVisible();
  await expect(results(page).getByRole("status")).toHaveText(/result/);
  await page.keyboard.press("ArrowDown");
  await expect(payment).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(page.getByText("SEED-PART-1").first()).toBeVisible();
});

test("a rep finds only their own buyers, and payments only with a payment permission; another company finds nothing", async ({ page }) => {
  // Tunde (rep1, may record payments): his buyer Bola and her payment;
  // never Ngozi's buyer Folake.
  await signIn(page, SEEDED.rep);
  let dialog = await openPhoneSearch(page);
  await dialog.getByRole("searchbox").fill("Folake");
  await expect(dialog.getByText("Nothing matches “Folake”.")).toBeVisible();
  await dialog.getByRole("searchbox").fill("0806 410 0003");
  await expect(dialog.getByText("Nothing matches “0806 410 0003”.")).toBeVisible();
  await dialog.getByRole("searchbox").fill("Bola");
  await expect(dialog.getByRole("link", { name: /Bola Adebayo/ }).first()).toBeVisible();
  await expect(dialog.getByRole("region", { name: "Payments" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Ngozi (rep2, no payment permission): her buyer Folake; no payments.
  await page.context().clearCookies();
  await signIn(page, "rep2@example.com");
  dialog = await openPhoneSearch(page);
  await dialog.getByRole("searchbox").fill("Folake");
  await expect(dialog.getByRole("link", { name: /Folake Adeyemi/ })).toBeVisible();
  await dialog.getByRole("searchbox").fill("SEED-");
  await expect(dialog.getByText("Nothing matches “SEED-”.")).toBeVisible();
  await page.keyboard.press("Escape");

  // Second Homes Ltd: nothing of Demo Estates Ltd.
  await page.context().clearCookies();
  await signIn(page, "owner2@example.com");
  dialog = await openPhoneSearch(page);
  for (const q of ["Bola", "A-9", "SEED-ONTIME", "0806 410 0021"]) {
    await dialog.getByRole("searchbox").fill(q);
    await expect(dialog.getByText(`Nothing matches “${q}”.`)).toBeVisible();
  }
});

test("only the latest request's answer is shown", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  // The answer for "Ad" (many buyers) is held back until after the answer
  // for "Adebayo" (one) has arrived.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/api\/v1\/search\?q=Ad$/, async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  const dialog = await openPhoneSearch(page);
  const box = dialog.getByRole("searchbox");
  await box.fill("Ad");
  await page.waitForRequest(/\/api\/v1\/search\?q=Ad$/);
  await box.fill("Adebayo");
  await expect(dialog.getByRole("link", { name: /Bola Adebayo/ }).first()).toBeVisible();
  release();
  await page.waitForResponse(/\/api\/v1\/search\?q=Ad$/);
  await page.waitForTimeout(300);
  await expect(dialog.getByRole("link", { name: /Folake Adeyemi/ })).toHaveCount(0);
  await expect(dialog.getByRole("link", { name: /Bola Adebayo/ }).first()).toBeVisible();
});
