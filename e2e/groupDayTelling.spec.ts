import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn, watchErrors } from "./helpers";
import { withoutLeaving } from "./shareSheet";

// 17 §B2, §B5 and §B6, slice 7b.8: asking buyers one by one, "Said yes", and
// who must be told when a day changes or is off. Links to WhatsApp are caught
// before they leave; every scenario makes its own QA records.
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const visible = { visible: true };
const seen = (page: Page, text: string | RegExp) => page.getByText(text).filter(visible);
const inDays = (days: number) => new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000 + days * 86_400_000).toISOString();

const enter = async (page: Page, who: string) => {
  await signIn(page, who);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
};
const makeBuyer = async (page: Page, first: string) => {
  const name = `${first} Tell ${crypto.randomBytes(3).toString("hex")}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await write(page.request, "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  return { id: buyer.id as string, name, e164: `+234${phone.slice(1)}` };
};
const makeDay = async (page: Page, extra: Record<string, unknown> = {}) => {
  const [estate] = (await read(page.request, "/estates")).estates;
  const { user } = await read(page.request, "/auth/me");
  const { day } = await write(page.request, "/inspection-days", { estateId: estate.id, startsAt: inDays(4), meetingPoint: "QA first gate", inChargeUserId: user.id, ...extra });
  return { id: day.id as string, path: `/inspections/days/${day.id}` };
};
const question = (page: Page, name: string) => page.getByRole("dialog", { name: `Did you send it to ${name}?` });
const links = (page: Page) => page.evaluate(() => (window as unknown as { links: string[] }).links);
const list = (page: Page, name: string) => page.getByRole("region", { name }).filter(visible);

test("asked, then said yes: asking takes no seat, and one tap puts them on the list", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await withoutLeaving(page);
  await enter(page, SEEDED.owner);
  const buyer = await makeBuyer(page, "Amaka");
  const day = await makeDay(page, { seats: 5 });

  await page.goto(day.path);
  await page.getByRole("link", { name: "Invite buyers" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Invite buyers" })).toBeVisible();
  await page.getByLabel("Find a buyer", { exact: true }).fill(buyer.name);
  await page.getByRole("button", { name: `Invite ${buyer.name}` }).click();
  const sheet = page.getByRole("dialog", { name: `Message to ${buyer.name}` });
  const words = sheet.getByLabel("The words that will be sent");
  await expect(words).toContainText("Would you like to come?");
  await expect(words).toContainText("Meet at: QA first gate");
  await sheet.getByLabel("Language").selectOption("pcm");
  await expect(words).toContainText("You go like come?");
  await sheet.getByRole("link", { name: "Send in WhatsApp" }).click();
  const [link] = await links(page);
  expect(link.startsWith(`https://wa.me/${buyer.e164.slice(1)}?text=`)).toBe(true);
  // The next follow-up isn't asked about: the day keeps its own lists.
  await expect(question(page, buyer.name).getByText("Wrong chat? Delete it there for everyone, then choose Not sent.")).toBeVisible();
  await question(page, buyer.name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(page.getByRole("button", { name: `Ask again: ${buyer.name}` })).toBeVisible();

  await page.goto(day.path);
  await expect(seen(page, "0 of 5 seats taken")).toBeVisible();
  const asked = list(page, "Asked, not on the list yet");
  await expect(asked.getByRole("listitem").filter({ hasText: buyer.name })).toBeVisible();
  await page.getByRole("button", { name: `Said yes: ${buyer.name}` }).click();
  await expect(seen(page, `${buyer.name} is on the list.`)).toBeVisible();
  await expect(seen(page, "1 of 5 seats taken")).toBeVisible();
  await expect(asked).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("a changed day: everyone is listed until they are told, by a message or some other way; then it is off", async ({ page }) => {
  test.setTimeout(120_000);
  await withoutLeaving(page);
  await enter(page, SEEDED.owner);
  // Both said yes on the phone: no message to either was ever logged.
  const [bola, chidi] = [await makeBuyer(page, "Bola"), await makeBuyer(page, "Chidi")];
  const day = await makeDay(page);
  await write(page.request, `/inspection-days/${day.id}/buyers`, { buyers: [bola, chidi].map(({ id }) => ({ buyerId: id, guests: 0 })) });

  await page.goto(day.path);
  await expect(list(page, "Buyers").getByRole("listitem")).toHaveCount(2);
  await expect(list(page, "To be told again")).toHaveCount(0);
  await page.getByRole("link", { name: "Change the day" }).click();
  await page.getByLabel("Where to meet").fill("QA second gate");
  await page.getByRole("button", { name: "Save changes" }).click();
  const toTell = list(page, "To be told again");
  await expect(toTell.getByRole("listitem")).toHaveCount(2);

  await page.getByRole("button", { name: `Tell them: ${bola.name}` }).click();
  const sheet = page.getByRole("dialog", { name: `Message to ${bola.name}` });
  await expect(sheet.getByLabel("The words that will be sent")).toContainText("Meet at: QA second gate");
  await sheet.getByRole("link", { name: "Send in WhatsApp" }).click();
  // Not sent: still to be told. Then sent.
  await question(page, bola.name).getByRole("button", { name: "Not sent" }).click();
  await expect(toTell.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: `Tell them: ${bola.name}` }).click();
  await sheet.getByRole("link", { name: "Send in WhatsApp" }).click();
  await question(page, bola.name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(toTell.getByRole("listitem")).toHaveCount(1);

  await page.getByRole("button", { name: `Tell them: ${chidi.name}` }).click();
  await page.getByRole("dialog", { name: `Message to ${chidi.name}` }).getByRole("button", { name: "I've told them" }).click();
  await expect(toTell).toHaveCount(0);
  await page.goto(`/buyers/${chidi.id}`);
  await expect(seen(page, "Told them that the group day changed or is cancelled")).toBeVisible();

  // Off: both must be told, and the list of group days says so.
  await write(page.request, `/inspection-days/${day.id}/cancel`, { reason: "Heavy rain" });
  await page.goto("/inspections/days");
  await expect(page.getByRole("link").filter({ hasText: "Check who must be told that it is cancelled." }).first()).toBeVisible();
  await page.goto(day.path);
  await expect(list(page, "To be told it is cancelled").getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: `Tell them: ${bola.name}` }).click();
  await expect(sheet.getByLabel("The words that will be sent")).toContainText("is cancelled");
});

test("a question left open is asked again on the day's page", async ({ page }) => {
  await withoutLeaving(page);
  await enter(page, SEEDED.owner);
  const buyer = await makeBuyer(page, "Dayo");
  const day = await makeDay(page);
  await page.goto(`${day.path}/invite`);
  await page.getByLabel("Find a buyer").fill(buyer.name);
  await page.getByRole("button", { name: `Invite ${buyer.name}` }).click();
  await page.getByRole("dialog", { name: `Message to ${buyer.name}` }).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(question(page, buyer.name)).toBeVisible();
  // The phone closed the page while WhatsApp was open.
  await page.goto(day.path);
  await question(page, buyer.name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(list(page, "Asked, not on the list yet").getByRole("listitem").filter({ hasText: buyer.name })).toBeVisible();
});

test("a rep asks and tells only their own buyers", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await enter(page, SEEDED.owner);
  const theirs = await makeBuyer(page, "Owners");
  const day = await makeDay(page);
  await write(page.request, `/inspection-days/${day.id}/buyers`, { buyers: [{ buyerId: theirs.id, guests: 0 }] });
  const context = await browser.newContext();
  const rep = await context.newPage();
  await enter(rep, SEEDED.rep);
  const own = await makeBuyer(rep, "Reps");
  await write(rep.request, `/inspection-days/${day.id}/buyers`, { buyers: [{ buyerId: own.id, guests: 0 }] });
  await page.goto(`${day.path}/change`);
  await page.getByLabel("Where to meet").fill("QA third gate");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(list(page, "To be told again").getByRole("listitem")).toHaveCount(2);
  await rep.goto(day.path);
  await expect(list(rep, "To be told again").getByRole("listitem")).toHaveCount(1);
  await expect(list(rep, "To be told again")).toContainText(own.name);
  await expect(rep.getByText(theirs.name)).toHaveCount(0);
  await context.close();
});
