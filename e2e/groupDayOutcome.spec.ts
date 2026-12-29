import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn } from "./helpers";

// 17 §B4, slice 7b.9: "How did it go?" after a group day, on the day's page,
// on Today and on the buyer's page. Asked once, and never needed.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const visible = { visible: true };
const seen = (page: Page, text: string | RegExp) => page.getByText(text).filter(visible);
const sheet = (page: Page) => page.getByRole("dialog").filter(visible);

// A day on now, and these buyers marked as Came.
const dayWhereCame = async (page: Page, names: string[]) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const { request } = page;
  const { estates } = await read(request, "/estates");
  const { user } = await read(request, "/auth/me");
  const { day } = await write(request, "/inspection-days", { estateId: estates[0].id, startsAt: new Date().toISOString(), meetingPoint: "QA estate gate", inChargeUserId: user.id });
  const ids: string[] = [];
  for (const name of names) {
    const phone = `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`;
    ids.push((await write(request, "/buyers", { name, phone, source: "whatsapp", confirmSimilar: true, assignedUserId: user.id })).buyer.id);
  }
  await write(request, `/inspection-days/${day.id}/buyers`, { buyers: ids.map((buyerId) => ({ buyerId })) });
  for (const buyerId of ids) await write(request, `/inspection-days/${day.id}/marks`, { buyerId, mark: "came", seen: "scheduled", tappedAgoMs: 0 });
  return { day: `/inspections/days/${day.id}`, ids };
};

test("on the day's page: one at a time, open or closed, with a count of what is missing", async ({ page }) => {
  test.setTimeout(120_000);
  const run = Date.now();
  const [gbenga, halima] = ["Gbenga", "Halima"].map((name) => `${name} After ${run}`);
  const { day } = await dayWhereCame(page, [gbenga, halima]);
  await page.goto(day);
  const figures = page.getByRole("region", { name: "This day in numbers" }).filter(visible);
  await expect(figures).toContainText("2 who came have nothing written yet about how it went.");

  await page.getByRole("button", { name: `How did it go with ${gbenga}?` }).click();
  // Nothing written is not an answer: the sheet stays and says so.
  await sheet(page).getByRole("button", { name: "Save outcome" }).click();
  await expect(sheet(page).getByRole("alert")).toBeVisible();
  await sheet(page).getByLabel("Interest").selectOption({ label: "Very interested" });
  await sheet(page).getByRole("button", { name: "Save outcome" }).click();
  await expect(seen(page, `Saved how it went with ${gbenga}.`)).toBeVisible();
  await expect(figures).toContainText("1 who came has nothing written yet about how it went.");
  await expect(page.getByRole("button", { name: `How did it go with ${gbenga}?` })).toHaveCount(0);
  // Written down: the mark can no longer be taken back at the gate.
  await expect(page.getByRole("button", { name: `Undo the mark on ${gbenga}` })).toHaveCount(0);

  await page.getByRole("button", { name: "Close the day" }).click();
  await sheet(page).getByRole("button", { name: /^Close/ }).last().click();
  await expect(page.getByRole("button", { name: "Open it again" })).toBeVisible();
  await page.getByRole("button", { name: `How did it go with ${halima}?` }).click();
  await sheet(page).getByLabel("Notes (optional)").fill("Liked the corner plots.");
  await sheet(page).getByRole("button", { name: "Save outcome" }).click();
  await expect(figures).not.toContainText("nothing written yet");
});

test("on Today: straight to the form, and the row goes when it is saved", async ({ page }) => {
  test.setTimeout(120_000);
  const name = `Idris After ${Date.now()}`;
  const { ids } = await dayWhereCame(page, [name]);
  await page.goto("/today");
  const row = page.getByRole("listitem").filter({ hasText: name }).filter(visible);
  // However long the Owner's list is by now: other tests leave their buyers on it.
  // The list by its name: the menu has list items too, and is there first.
  const rows = page.getByRole("list", { name: "To do today" }).filter(visible).getByRole("listitem");
  const more = page.getByRole("button", { name: "Show 20 more" }).filter(visible);
  await expect(rows.first()).toBeVisible();
  while (!(await row.count()) && (await more.count())) {
    const before = await rows.count();
    await more.click();
    await expect.poll(() => rows.count()).toBeGreaterThan(before);
  }
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Came on .+\. How did it go\?/);
  const closed = row.getByRole("button", { expanded: false }).first();
  if (await closed.count()) await closed.click();
  await row.getByRole("button", { name: "How did it go?", exact: true }).click();
  // They came: nobody is asked that again.
  await expect(sheet(page).getByRole("form", { name: "How did it go?" })).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: "No-show" })).toHaveCount(0);
  await sheet(page).getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(sheet(page)).toHaveCount(0);
  await row.getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByLabel("Interest").selectOption({ label: "Interested" });
  await sheet(page).getByRole("button", { name: "Save outcome" }).click();
  await page.getByRole("button", { name: "Not now" }).filter(visible).click();
  // Off the day's list. With nothing planned they are under "No next step" now
  // (15 §2.3), so their name may well be on the page again.
  await expect(rows.filter({ hasText: name })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "How did it go?", exact: true })).toHaveCount(0);
  const after = await read(page.request, `/daily-list/buyers/${ids[0]}`);
  expect([after.section, after.row.reason]).toEqual(["no_next_step", "no_next_step"]);
  expect(after.row.line).toMatch(/^No next step\. Came on \d+ \w{3}$/);
  const { inspections } = await read(page.request, `/inspections?buyerId=${ids[0]}`);
  expect(inspections[0]).toMatchObject({ status: "completed", needsOutcome: false, outcome: { interestLevel: "medium" } });
});

test("on the buyer's page: the visit asks, and the timeline says it was written", async ({ page }) => {
  const name = `Jumoke After ${Date.now()}`;
  const { ids } = await dayWhereCame(page, [name]);
  await page.goto(`/buyers/${ids[0]}`);
  await page.getByRole("button", { name: "How did it go?" }).filter(visible).click();
  await page.getByLabel("Interest").filter(visible).selectOption({ label: "Very interested" });
  await page.getByRole("button", { name: "Save outcome" }).click();
  await expect(seen(page, "Interest: Very interested").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "How did it go?" }).filter(visible)).toHaveCount(0);
  await page.reload();
  await expect(seen(page, "How the inspection went was written down")).toBeVisible();
});
