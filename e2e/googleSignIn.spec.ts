import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, uniqueEmail } from "./helpers";

// Doc 19 §D, with THE TEST GOOGLE SERVICE (estapath-backend/tests/helpers/
// googleTestService.ts): it stands in for Google and is never Google.
const TEST_GOOGLE = "http://localhost:4300";

const signInWithGoogle = (page: Page) => page.getByRole("button", { name: "Sign in with Google" });

// From a page with the button to the test service, and back as this person.
const through = async (page: Page, person: { email: string; firstName?: string; unconfirmed?: boolean }, button = signInWithGoogle(page)) => {
  await button.click();
  await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
  expect(page.url().startsWith(TEST_GOOGLE)).toBe(true);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  if (person.firstName) await page.getByLabel("First name").fill(person.firstName);
  if (person.unconfirmed) await page.getByLabel("This email isn't confirmed").check();
  await page.getByRole("button", { name: "Continue" }).click();
};

// Nothing after the address, ever (correction 3).
const expectFinishingPage = async (page: Page) => {
  await expect(page).toHaveURL(`${E2E.appUrl}/google`);
};

test("sign-in and sign-up offer Google, and ask nobody but us for anything", async ({ page }) => {
  const others: string[] = [];
  page.on("request", (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol.startsWith("http") && ![E2E.appUrl, E2E.apiUrl].includes(origin)) others.push(request.url());
  });
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

  for (const [address, name] of [["/sign-in", "Sign in with Google"], ["/sign-up", "Sign up with Google"]]) {
    await page.goto(address);
    const button = page.getByRole("button", { name });
    await expect(button).toBeEnabled();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    // The official G, really loaded.
    expect(await button.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(80);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.fonts.check('500 16px "GoogleSans-Button"', "Sign"))).toBe(true);
  }
  expect(others).toEqual([]);
  expect(problems).toEqual([]);
});

test("a sales rep is told Google is for Owners, with their email filled in and never in an address", async ({ page }) => {
  const addresses: string[] = [];
  page.on("framenavigated", (frame) => addresses.push(frame.url()));
  await page.goto("/sign-in");
  await through(page, { email: SEEDED.rep });

  await expectFinishingPage(page);
  await expect(page.getByText("Google is for Owners and Admins. Sign in with your email and password.")).toBeVisible();
  await expect(page.getByTestId("sign-in-email")).toHaveText(SEEDED.rep);
  // The test service's own page isn't ours to check.
  expect(addresses.filter((address) => address.startsWith(E2E.appUrl) && /@|%40|email|reason/i.test(address))).toEqual([]);
  // Nor in anything the browser keeps.
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie)).not.toContain(SEEDED.rep);

  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/today/);
});

test("saying no at Google comes back to the form, and the button works again", async ({ page }) => {
  await page.goto("/sign-in");
  await signInWithGoogle(page).click();
  await page.getByRole("button", { name: "No, go back" }).click();
  await expectFinishingPage(page);
  await expect(page.getByText("You didn't finish with Google. Try again, or use your email.")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();

  await through(page, { email: SEEDED.rep });
  await expect(page.getByText("Google is for Owners and Admins.", { exact: false }).first()).toBeVisible();
});

test("an email Google hasn't confirmed reads the same with and without an account", async ({ page }) => {
  for (const email of [SEEDED.owner, uniqueEmail("nobody")]) {
    await page.goto("/sign-in");
    await through(page, { email, unconfirmed: true });
    await expectFinishingPage(page);
    await expect(page.getByText("Google hasn't confirmed this email yet. Confirm it with Google, or use your email and password here.")).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);
  }
});

test("Back from Google's page leaves a button that works", async ({ page }) => {
  await page.goto("/sign-in");
  await signInWithGoogle(page).click();
  await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
  await page.goBack();
  await expect(signInWithGoogle(page)).toBeEnabled();
});

test("the finishing page opened by itself says to start again", async ({ page }) => {
  await page.goto("/google");
  await expect(page.getByText("Start again from this browser.")).toBeVisible();
  await expect(signInWithGoogle(page)).toBeEnabled();
});

test("inside another app's browser there is a sentence, not a button", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E.appUrl, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0" });
  const page = await context.newPage();
  await page.goto("/sign-in");
  await expect(page.getByText("To use Google, open this page in Chrome or Safari.")).toBeVisible();
  await expect(signInWithGoogle(page)).toHaveCount(0);
  await expect(page.getByLabel("Email")).toBeVisible();
  await context.close();
});

test("the staff console's sign-in has no Google button", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByText("Google")).toHaveCount(0);
});
