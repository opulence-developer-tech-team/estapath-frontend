import { Browser, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { api, COMPANY_PASSWORD, newCompany, post } from "./company";
import { dropReadsAtEnd, latestEmail, openMenu, SEEDED, signIn, uniqueEmail } from "./helpers";

// Part 8.2, slice 7 (doc 19 §C): an invited sales rep's first sign-in.

dropReadsAtEnd(test);

const tour = (page: Page) => page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Skip" }) });
const card = (page: Page, name: string) => tour(page).getByRole("heading", { name });
const elsewhere = async (browser: Browser) => (await browser.newContext({ baseURL: E2E.appUrl })).newPage();
const isWaiting = async (page: Page) => (await (await page.request.get(api("/auth/me"))).json()).data.user.tourWaiting as boolean;

// Invited by a new company's Owner; accepts on `page` through the real form.
const acceptAsRep = async (page: Page, browser: Browser, permissions: string[] = []) => {
  const owner = await elsewhere(browser);
  await newCompany(owner, "Tour Homes");
  const email = uniqueEmail("tour");
  await post(owner, "/invitations", { email, role: "sales_rep", permissions });
  const link = new URL((await latestEmail(owner.request, email)).link!);
  await page.goto(link.pathname + link.search);
  await page.getByLabel("First name").fill("Kemi");
  await page.getByLabel("Last name").fill("Ade");
  await page.getByLabel("Password", { exact: true }).fill(COMPANY_PASSWORD);
  await page.getByLabel("Confirm password").fill(COMPANY_PASSWORD);
  await page.getByRole("button", { name: "Join team" }).click();
  await expect(page).toHaveURL(/\/today/);
  return { email, owner };
};

test("a rep who may record payments sees four cards once, on any device", async ({ page, browser }) => {
  const { email, owner } = await acceptAsRep(page, browser, ["record_payments"]);
  await expect(card(page, "Start with Today")).toBeFocused();
  await expect(tour(page)).toContainText("1 of 4");
  // A tap beside it doesn't lose it.
  await page.mouse.click(5, 5);
  await tour(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page, "Everything about a buyer")).toBeFocused();
  await tour(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page, "When a buyer pays")).toBeVisible();
  await tour(page).getByRole("button", { name: "Back" }).click();
  await expect(tour(page)).toContainText("2 of 4");
  await tour(page).getByRole("button", { name: "Next" }).click();
  await tour(page).getByRole("button", { name: "Next" }).click();
  await expect(card(page, "On a group day")).toBeVisible();
  const saved = page.waitForResponse((res) => res.url().endsWith("/auth/me/first-steps") && res.request().method() === "PATCH");
  await tour(page).getByRole("button", { name: "Start" }).click();
  await expect(tour(page)).toHaveCount(0);
  expect((await saved).ok()).toBe(true);

  const laptop = await elsewhere(browser);
  await signIn(laptop, email, COMPANY_PASSWORD);
  await expect(laptop).toHaveURL(/\/today/);
  await laptop.waitForLoadState("networkidle");
  await expect(tour(laptop)).toHaveCount(0);

  // Again, when they ask, and only then.
  await openMenu(laptop, "Show me around");
  await expect(card(laptop, "Start with Today")).toBeVisible();
  await laptop.keyboard.press("Escape");
  await expect(tour(laptop)).toHaveCount(0);
  await expect(laptop).toHaveURL(/\/today$/);
  await laptop.context().close();
  await owner.context().close();
});

test("a rep without that permission sees three; Skip is enough", async ({ page, browser }) => {
  const { owner } = await acceptAsRep(page, browser);
  await expect(tour(page)).toContainText("1 of 3");
  expect(await isWaiting(page)).toBe(true);
  const saved = page.waitForResponse((res) => res.url().endsWith("/auth/me/first-steps"));
  await tour(page).getByRole("button", { name: "Skip" }).click();
  await saved;
  expect(await isWaiting(page)).toBe(false);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(tour(page)).toHaveCount(0);
  await owner.context().close();
});

test("Today works when the tour's scripts can't arrive: nothing is said, unless they asked for it", async ({ page, browser }) => {
  let blocked = 0;
  await page.route("**/_next/static/**/*.js", async (route) => {
    const res = await route.fetch();
    const body = await res.text();
    if (!body.includes("Start with Today")) return route.fulfill({ response: res, body });
    blocked += 1;
    return route.abort();
  });
  const { owner } = await acceptAsRep(page, browser);
  await expect.poll(() => blocked).toBeGreaterThan(0);
  await expect(page.getByRole("link", { name: "Add buyer" }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await isWaiting(page)).toBe(true);
  await openMenu(page, "Show me around");
  await expect(page.getByRole("dialog").getByRole("button", { name: "Try again" })).toBeVisible();
  await owner.context().close();
});

test("the tour closes at once even when that can't be saved", async ({ page, browser }) => {
  await page.route("**/auth/me/first-steps", (route) => route.abort());
  const { owner } = await acceptAsRep(page, browser);
  await tour(page).getByRole("button", { name: "Skip" }).click();
  await expect(tour(page)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Add buyer" }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert").filter({ visible: true })).toHaveCount(0);
  // Not saved: it waits for the next time.
  expect(await isWaiting(page)).toBe(true);
  await owner.context().close();
});

test("a rep who was here before, and an Owner, get no tour", async ({ page, browser }) => {
  await signIn(page, SEEDED.rep);
  await expect(page).toHaveURL(/\/today/);
  await page.waitForLoadState("networkidle");
  await expect(tour(page)).toHaveCount(0);
  const owner = await elsewhere(browser);
  await newCompany(owner, "No Tour Homes");
  await owner.goto("/today?tour=show");
  await owner.waitForLoadState("networkidle");
  await expect(tour(owner)).toHaveCount(0);
  await owner.context().close();
});
