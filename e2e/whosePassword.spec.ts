import { Browser, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { COMPANY_PASSWORD } from "./company";
import { latestEmail, SEEDED, signIn, uniqueEmail } from "./helpers";
import { arrived } from "./streamedPage";

// Doc 19 §D9: nobody learns on screen that an email has an account, and
// whoever owns the inbox ends with a password they chose.

const MINE = "M1ne!Passw0rd";

const signUp = async (page: Page, email: string, company: string, password = COMPANY_PASSWORD) => {
  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name"));
  await page.getByLabel("Company name").fill(company);
  await expect(page.getByLabel("Currency")).toHaveValue("NGN");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Obi");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
};

const typeCode = async (page: Page, code: string) => {
  await page.getByLabel("Code").fill(code);
  await page.getByRole("button", { name: "Verify email" }).click();
};

const elsewhere = async (browser: Browser, email: string) => {
  const context = await browser.newContext({ baseURL: E2E.appUrl });
  const page = await context.newPage();
  await page.goto(`/verify-email?email=${encodeURIComponent(email)}`);
  return page;
};

test("signs up on a phone, types the code on a laptop, gives their own password, and is in", async ({ page, browser, request }) => {
  const email = uniqueEmail("phone");
  await signUp(page, email, "Two Devices Homes");
  const laptop = await elsewhere(browser, email);
  await typeCode(laptop, (await latestEmail(request, email)).code!);

  await expect(laptop.getByText("Your email is confirmed. Type the password you chose when you signed up Two Devices Homes.")).toBeVisible();
  await laptop.getByLabel("Password", { exact: true }).fill("N0t!TheOne");
  await laptop.getByRole("button", { name: "Sign in" }).click();
  await expect(laptop.getByText("That password is incorrect.")).toBeVisible();
  await laptop.getByLabel("Password", { exact: true }).fill(COMPANY_PASSWORD);
  await laptop.getByRole("button", { name: "Sign in" }).click();
  await expect(laptop).toHaveURL(/\/setup/);
  // Nothing typed is kept by the browser.
  expect(await laptop.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain(COMPANY_PASSWORD);
  await laptop.context().close();
});

test("a stranger signed up with this email: its owner chooses a password, and the stranger's opens nothing", async ({ page, browser, request }) => {
  const email = uniqueEmail("mine");
  await signUp(page, email, "Their Company");
  const mine = await elsewhere(browser, email);
  await typeCode(mine, (await latestEmail(request, email)).code!);
  await mine.getByRole("button", { name: "I didn't choose one, or I forgot it" }).click();
  await mine.getByLabel("New password", { exact: true }).fill(MINE);
  await mine.getByLabel("Confirm new password").fill("M1ne!Different");
  await mine.getByRole("button", { name: "Set password and sign in" }).click();
  await expect(mine.getByText("Passwords do not match.")).toBeVisible();
  await mine.getByLabel("Confirm new password").fill(MINE);
  await mine.getByRole("button", { name: "Set password and sign in" }).click();
  await expect(mine).toHaveURL(/\/setup/);
  await mine.context().close();

  await signIn(page, email, COMPANY_PASSWORD);
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in/);
});

test("an email with an account looks the same as a new one, all the way; its inbox is told", async ({ page }) => {
  const seen: string[] = [];
  for (const email of [uniqueEmail("new"), SEEDED.rep]) {
    await signUp(page, email, "Curious Homes", MINE);
    const words = async () => (await page.locator("main").innerText()).replaceAll(email, "EMAIL").replace(/\d+s\./, "");
    const shown = [await words()];
    await typeCode(page, "000000");
    await expect(page.getByText("That code didn't work.", { exact: false })).toBeVisible();
    shown.push(await words());
    await signIn(page, email, MINE);
    await expect(page).toHaveURL(/\/verify-email/);
    shown.push(await words());
    seen.push(shown.join("\n"));
  }
  expect(seen[1]).toBe(seen[0]);
  // The person's own password still opens their own account.
  await signIn(page, SEEDED.rep);
  await expect(page).toHaveURL(/\/today/);
});

test("the password step can go back to the code", async ({ page, browser, request }) => {
  const email = uniqueEmail("back");
  await signUp(page, email, "Back Homes");
  const other = await elsewhere(browser, email);
  await typeCode(other, (await latestEmail(request, email)).code!);
  await other.getByRole("button", { name: "Type another code" }).click();
  await expect(other.getByLabel("Code")).toHaveValue("");
  await other.context().close();
});
