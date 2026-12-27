import { expect, Page, Route, test } from "@playwright/test";
import { SEEDED, signIn, greeting } from "./helpers";

// P2-FIX: when the API answers 503 (its database is unreachable) or doesn't
// answer in time, the app says so with a Try again button; a GET is sent
// once more on its own first. The API's failures are simulated here by
// answering for it.

const MESSAGE = "Service temporarily unavailable, please try again.";
const UNAVAILABLE = {
  status: 503,
  contentType: "application/json",
  headers: { "Retry-After": "5" },
  body: JSON.stringify({ message: "unavailable", description: MESSAGE, data: null }),
};

const alert = (page: Page) => page.locator("p[role=alert]").filter({ visible: true });
const tryAgain = (page: Page) => page.getByRole("button", { name: "Try again" }).filter({ visible: true });
const seededEstate = (page: Page) =>
  page.getByRole("list", { name: "Estates" }).filter({ visible: true }).locator("li").filter({ hasText: "Palm Grove Estate" });
// One matcher per path: page.unroute needs the same function page.route got.
const ESTATES = (url: URL) => url.pathname === "/api/v1/estates";
const LOGIN = (url: URL) => url.pathname === "/api/v1/auth/login";

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

test("a page whose first load gets a 503 is loaded again on its own", async ({ page }) => {
  await signedIn(page);
  let calls = 0;
  await page.route(ESTATES, (route: Route) => {
    calls += 1;
    return calls === 1 ? route.fulfill(UNAVAILABLE) : route.continue();
  });

  await page.goto("/estates");
  await expect(seededEstate(page)).toBeVisible();
  expect(calls).toBe(2);
  await expect(alert(page)).toHaveCount(0);
});

test("while the service stays unavailable, a page shows the message and Try again loads it", async ({ page }) => {
  await signedIn(page);
  let calls = 0;
  await page.route(ESTATES, (route: Route) => {
    calls += 1;
    return route.fulfill(UNAVAILABLE);
  });

  await page.goto("/estates");
  await expect(alert(page)).toContainText(MESSAGE);
  await expect(tryAgain(page)).toBeVisible();
  // The first load and its one automatic retry; nothing more.
  expect(calls).toBe(2);

  await page.unroute(ESTATES);
  await tryAgain(page).click();
  await expect(seededEstate(page)).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
});

test("sign-in during an outage shows the message, is not repeated on its own, and Try again signs in", async ({ page }) => {
  let calls = 0;
  await page.route(LOGIN, (route: Route) => {
    calls += 1;
    return route.fulfill(UNAVAILABLE);
  });

  await signIn(page, SEEDED.owner);
  await expect(alert(page)).toContainText(MESSAGE);
  expect(calls).toBe(1);

  await page.unroute(LOGIN);
  await tryAgain(page).click();
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
});

test("a request that times out shows the same message with Try again", async ({ page }) => {
  test.setTimeout(90_000);
  await page.route(LOGIN, async (route: Route) => {
    // Longer than the app's 15-second request timeout.
    await new Promise((resolve) => setTimeout(resolve, 16_000));
    await route.fulfill(UNAVAILABLE).catch(() => undefined);
  });

  await signIn(page, SEEDED.owner);
  await expect(alert(page)).toContainText(MESSAGE, { timeout: 25_000 });

  await page.unroute(LOGIN);
  await tryAgain(page).click();
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
});

// 6 December 2026: against the distant test database a money write can take
// more than 15 s and still be saved (the production-mode walkthrough saw a
// reversal saved after the browser had said "Service temporarily
// unavailable"). A write with an Idempotency-Key is safe to wait for, and
// Try again would only replay it, so the browser waits longer for it.
const RECORD_PAYMENT = (url: URL) => url.pathname === "/api/v1/payments";

test("a money write that takes longer than 15 s is waited for and saved", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page);
  await page.route(RECORD_PAYMENT, async (route: Route) => {
    if (route.request().method() !== "POST") return route.continue();
    await new Promise((resolve) => setTimeout(resolve, 17_000));
    await route.continue();
  });
  await page.goto("/payments/new");
  const form = page.getByRole("form", { name: "Record a payment" });
  await form.getByLabel("Amount (NGN)").fill("150000");
  await form.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await form.getByLabel("Reference (optional)").fill(`QA slow write ${Date.now()}`);
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/, { timeout: 40_000 });
  await expect(page.locator("header").getByText("Waiting to be verified").filter({ visible: true })).toBeVisible();
  await expect(alert(page)).toHaveCount(0);
});
