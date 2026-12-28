import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn } from "./helpers";

// Parts of a page whose scripts come only when they are opened (17 §C3). With
// no network that must never take the page away: at the gate they are already
// on the phone, and anywhere else the page says so and lets them try again.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const sheet = (page: Page) => page.getByRole("dialog").filter({ visible: true });
const enter = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const { user } = await read(page.request, "/auth/me");
  const { estates } = await read(page.request, "/estates");
  return { userId: user.id as string, estateId: estates[0].id as string };
};
const addBuyer = async (page: Page, name: string, assignedUserId: string) =>
  (await write(page.request, "/buyers", { name, phone: `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`, source: "whatsapp", confirmSimilar: true, assignedUserId })).buyer.id as string;
const SCRIPTS = "**/_next/static/chunks/**";

test("at the gate with no network, every sheet still opens and the page stays", async ({ page, context }) => {
  const { userId, estateId } = await enter(page);
  const name = `Tobi Nosignal ${Date.now()}`;
  const buyerId = await addBuyer(page, name, userId);
  const { day } = await write(page.request, "/inspection-days", { estateId, startsAt: new Date().toISOString(), meetingPoint: "QA estate gate", inChargeUserId: userId });
  await write(page.request, `/inspection-days/${day.id}/buyers`, { buyers: [{ buyerId }] });
  await page.goto(`/inspections/days/${day.id}`);
  await expect(page.getByRole("button", { name: `Came: ${name}` })).toBeEnabled();
  await page.waitForLoadState("networkidle");

  await context.setOffline(true);
  for (const button of ["Someone else came", `Change ${name}`, "Close the day", "Who can mark everyone", "Cancel the day"]) {
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(sheet(page), button).toBeVisible();
    await expect(sheet(page).getByRole("alert"), button).toHaveCount(0);
    await sheet(page).getByRole("button", { name: "Close", exact: true }).first().click();
    await expect(sheet(page)).toHaveCount(0);
  }
  await page.getByRole("button", { name: `Came: ${name}` }).click();
  await expect(page.getByText(/^1 mark is waiting to be saved\./).filter({ visible: true })).toBeVisible();
  await context.setOffline(false);
});

test("on a buyer's page, a form that can't load says so, keeps the page and opens on Try again", async ({ page }) => {
  const { userId } = await enter(page);
  const name = `Uche Nosignal ${Date.now()}`;
  await page.goto(`/buyers/${await addBuyer(page, name, userId)}`);
  const book = page.getByRole("button", { name: "Book inspection" });
  await expect(book).toBeEnabled();
  await page.waitForLoadState("networkidle");
  await page.route(SCRIPTS, (route) => route.abort());
  await book.click();
  const card = page.getByRole("region", { name: "Inspections" }).filter({ visible: true });
  await expect(card.getByRole("alert")).toContainText("Network error. Please check your internet connection.", { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.unroute(SCRIPTS);
  await card.getByRole("button", { name: "Try again" }).click();
  await expect(card.getByLabel("Estate", { exact: true })).toBeVisible();
});
