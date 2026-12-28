import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn } from "./helpers";

// On a slow network a form's lists come after the form. What was already chosen
// must stay chosen: saving early, or waiting, never changes it.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const enter = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const { users } = await read(page.request, "/users");
  const { estates } = await read(page.request, "/estates");
  return { rep: users.find((user: { email: string }) => user.email === SEEDED.rep), estateId: estates[0].id as string };
};
// The browser's own reads of a list wait until they are let go.
const hold = async (page: Page, reads: RegExp) => {
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(reads, async (route) => {
    await held;
    await route.continue();
  });
  return () => letGo();
};
const holdTeam = (page: Page) => hold(page, /\/api\/v1\/users(\?|$)/);
const later = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

test("changing an inspection before the team has loaded keeps who handles it, and shows them after", async ({ page }) => {
  const { rep, estateId } = await enter(page);
  const { buyer } = await write(page.request, "/buyers", { name: `Zainab Slowlist ${Date.now()}`, phone: `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`, source: "whatsapp", confirmSimilar: true });
  const { inspection } = await write(page.request, "/inspections", { buyerId: buyer.id, estateId, type: "physical", scheduledAt: later(3), handledByUserId: rep.id });
  const letGo = await holdTeam(page);
  await page.goto(`/buyers/${buyer.id}`);
  const card = page.getByRole("region", { name: "Inspections" }).filter({ visible: true });
  await card.getByRole("button", { name: "Change", exact: true }).click();
  await expect(card.getByLabel("Estate", { exact: true })).toHaveValue(estateId);
  await card.getByRole("button", { name: "Save change" }).click();
  await expect(card.getByRole("button", { name: "Save change" })).toHaveCount(0);
  const { inspections } = await read(page.request, `/inspections?buyerId=${buyer.id}`);
  expect(inspections[0].id).toBe(inspection.id);
  expect(inspections[0].handledBy?.id).toBe(rep.id);

  await card.getByRole("button", { name: "Change", exact: true }).click();
  letGo();
  await expect(card.getByLabel("Handled by").getByRole("option")).not.toHaveCount(1);
  await expect(card.getByLabel("Handled by")).toHaveValue(rep.id);
});

test("changing only the time of an inspection keeps its plot and who handles it", async ({ page }) => {
  const { rep, estateId } = await enter(page);
  const { unit } = await write(page.request, "/units", { estateId, label: `S-${crypto.randomInt(1_000_000)}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 1_000_000_000 });
  const { buyer } = await write(page.request, "/buyers", { name: `Tomi Samevisit ${Date.now()}`, phone: `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`, source: "whatsapp", confirmSimilar: true });
  await write(page.request, "/inspections", { buyerId: buyer.id, estateId, unitId: unit.id, type: "physical", scheduledAt: later(3), handledByUserId: rep.id });
  await page.goto(`/buyers/${buyer.id}`);
  const card = page.getByRole("region", { name: "Inspections" }).filter({ visible: true });
  await card.getByRole("button", { name: "Change", exact: true }).click();
  // Both lists are here, as for anybody who takes a moment to choose the time.
  await expect(card.getByLabel("Handled by").getByRole("option")).not.toHaveCount(0);
  await expect(card.getByLabel("Plot or unit (optional)").getByRole("option", { name: unit.label, exact: true })).toHaveCount(1);
  await page.waitForLoadState("networkidle");
  await card.getByLabel(/^When/).fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 16));
  await card.getByRole("button", { name: "Save change" }).click();
  await expect(card.getByRole("button", { name: "Save change" })).toHaveCount(0);
  const { inspections } = await read(page.request, `/inspections?buyerId=${buyer.id}`);
  expect({ unit: inspections[0].unit?.id, handledBy: inspections[0].handledBy?.id }).toEqual({ unit: unit.id, handledBy: rep.id });
});

test("changing a group day before the team has loaded keeps the person in charge", async ({ page }) => {
  const { rep, estateId } = await enter(page);
  const { day } = await write(page.request, "/inspection-days", { estateId, startsAt: later(4), meetingPoint: "QA estate gate", inChargeUserId: rep.id });
  const letGo = await holdTeam(page);
  await page.goto(`/inspections/days/${day.id}/change`);
  await page.getByLabel("Seats (optional)").fill("9");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("0 of 9 seats taken").filter({ visible: true })).toBeVisible();
  expect((await read(page.request, `/inspection-days/${day.id}`)).day.inCharge.id).toBe(rep.id);
  letGo();
});

test("changing an estate before the states have loaded keeps its state", async ({ page }) => {
  await enter(page);
  const { estate } = await write(page.request, "/estates", { name: `QA Slowstate ${Date.now()}`, location: { region: "Lagos", city: "Epe" } });
  const letGo = await hold(page, /\/organizations\/current\/market/);
  await page.goto(`/estates/${estate.id}/edit`);
  await page.getByLabel("City or town").fill("Ibeju-Lekki");
  await page.getByRole("button", { name: /^Save/ }).click();
  await expect(page).toHaveURL(new RegExp(`/estates/${estate.id}$`));
  const saved = (await read(page.request, `/estates/${estate.id}`)).estate;
  expect(saved.location).toMatchObject({ region: "Lagos", city: "Ibeju-Lekki" });
  letGo();
});
