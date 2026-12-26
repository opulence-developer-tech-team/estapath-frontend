import crypto from "crypto";
import { APIRequestContext, BrowserContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { clearServerFaults, greeting, SEEDED, signIn, watchErrors } from "./helpers";
import { clickSignOut } from "./signOut";

// Phase 6 slice 3 (15 §6 to §8): a message from the person's own phone. The
// link is stopped in the browser: WhatsApp is never opened.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const write = async (request: APIRequestContext, method: "post" | "patch", route: string, data: unknown) => {
  const res = await request[method](api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const DAY_MS = 86_400_000;
const visible = { visible: true };
const nameOf = (word: string) => `${word} Qa${crypto.randomBytes(4).toString("hex").replace(/\d/g, (digit) => "ghijklmnop"[Number(digit)])}`;
const buyerWithCall = async (page: Page, word: string, more: Record<string, unknown> = {}) => {
  const name = nameOf(word);
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const due = { nextAction: "Ring", nextActionAt: new Date(Date.now() - 2 * DAY_MS).toISOString() };
  const { buyer } = await write(page.request, "post", "/buyers", { name, phone, source: "whatsapp", confirmSimilar: true, ...due, ...more });
  return { id: buyer.id as string, name, e164: buyer.phoneE164 as string };
};
const buyerNow = async (page: Page, id: string) => (await (await page.request.get(api(`/buyers/${id}`))).json()).data.buyer;
const messagesOf = async (page: Page, id: string) =>
  (await (await page.request.get(api(`/buyers/${id}/timeline`))).json()).data.events.filter((event: { kind: string }) => event.kind === "conversation_message");

const rowOf = (page: Page, name: string) => page.getByRole("list", { name: "To do today" }).getByRole("listitem").filter({ hasText: name }).filter(visible);
const sheet = (page: Page) => page.getByRole("dialog").filter(visible);
const openRow = async (page: Page, name: string) => {
  const more = page.getByRole("button", { name: "Show 20 more" }).filter(visible);
  while (await more.count()) {
    const before = await page.getByRole("list", { name: "To do today" }).filter(visible).getByRole("listitem").count();
    await more.click();
    await expect.poll(() => page.getByRole("list", { name: "To do today" }).filter(visible).getByRole("listitem").count()).toBeGreaterThan(before);
  }
  const button = rowOf(page, name).getByRole("button", { expanded: false }).first();
  if (await button.count()) await button.click();
  await expect(rowOf(page, name).getByLabel("What to know")).toBeVisible();
};
const today = async (page: Page) => {
  await page.goto("/today");
  await expect(page.getByText(/· (\d+ to do|nothing to do)$/).filter(visible)).toBeVisible();
};

// Notes every link that would leave for WhatsApp or SMS, and stops it.
const holdLinks = async (context: BrowserContext) => {
  await context.addInitScript(() => {
    const opened: string[] = JSON.parse(sessionStorage.getItem("qa_links") ?? "[]");
    document.addEventListener("click", (event) => {
      const link = (event.target as HTMLElement).closest?.("a[href^='https://wa.me/'], a[href^='sms:'], a[href^='tel:']") as HTMLAnchorElement | null;
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      opened.push(link.getAttribute("href")!);
      sessionStorage.setItem("qa_links", JSON.stringify(opened));
    });
  });
};
const linksOpened = (page: Page): Promise<string[]> => page.evaluate(() => JSON.parse(sessionStorage.getItem("qa_links") ?? "[]"));

test.beforeEach(async ({ context, page }) => {
  await holdLinks(context);
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1 }).filter(visible)).toHaveText(greeting());
});
// A question left open is asked first on the rep's next visit, over the page:
// each test answers its own.
test.afterEach(async ({ context, request }) => {
  await clearServerFaults(request);
  const list = await context.request.get(api("/daily-list"));
  if (!list.ok()) return;
  for (const question of (await list.json()).data.questions) await write(context.request, "post", `/buyers/${question.buyer.id}/messages/answer`, { key: question.key, answer: "not_sent" });
});

test("two taps: the link holds the edited words and the number, and Yes logs it and clears the row", async ({ page }) => {
  const errors = watchErrors(page);
  const { id, name, e164 } = await buyerWithCall(page, "Chidi");
  await today(page);
  await openRow(page, name);
  const box = rowOf(page, name).getByLabel("Message", { exact: true });
  await expect(box).toHaveValue(/^Good day Chidi, this is /);
  const words = "Good day Chidi & family,\n50% of #1 + ₦500,000? 👍 Ẹ ṣé";
  await box.fill(words);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page).getByRole("heading", { name: `Did you send it to ${name}?` })).toBeVisible();
  const [link] = await linksOpened(page);
  expect(link).toBe(`https://wa.me/${e164.slice(1)}?text=${encodeURIComponent(words)}`);
  // Opening it logged nothing.
  expect(await messagesOf(page, id)).toHaveLength(0);
  await expect(sheet(page).getByLabel("What to do")).toHaveValue("Follow up again");
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  const [{ message }] = await messagesOf(page, id);
  expect(message).toMatchObject({ body: words, channel: "whatsapp", purpose: "follow_up", edited: true, draftSource: "template", status: "logged_by_rep" });
  expect((await buyerNow(page, id)).nextAction).toBe("Follow up again");
  expect(errors).toEqual([]);
});

test("the page closes while WhatsApp is open: asked again on coming back; Not sent keeps the row", async ({ page, context }) => {
  const { id, name } = await buyerWithCall(page, "Funke");
  await today(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  await page.close();
  const back = await context.newPage();
  await today(back);
  await expect(sheet(back).getByRole("heading", { name: `Did you send it to ${name}?` })).toBeVisible();
  await sheet(back).getByRole("button", { name: "Not sent" }).click();
  await expect(sheet(back)).toHaveCount(0);
  await openRow(back, name);
  expect(await messagesOf(back, id)).toHaveLength(0);
  await today(back);
  await expect(back.getByRole("region", { name: "Messages to answer for" })).toHaveCount(0);
});

test("the network fails as the link opens: the phone's own copy asks, and is logged", async ({ page, context }) => {
  const { id, name } = await buyerWithCall(page, "Emeka");
  await page.route("**/messages/opened", (route) => route.abort());
  await today(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  await page.close();
  const back = await context.newPage();
  await today(back);
  await sheet(back).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(rowOf(back, name)).toHaveCount(0);
  await expect.poll(async () => (await messagesOf(back, id)).length).toBe(1);
  expect(await back.evaluate(() => localStorage.getItem("estapath_open_messages"))).toBeNull();
});

test("Yes while offline is kept on the phone and saved once back online", async ({ page, context }) => {
  const { id, name } = await buyerWithCall(page, "Halima");
  await today(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  await context.setOffline(true);
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(page.getByText("Kept on this phone. It will be saved when you're back online.").filter(visible)).toBeVisible();
  await context.setOffline(false);
  await expect.poll(async () => (await messagesOf(page, id)).length, { timeout: 15_000 }).toBe(1);
});

test("a page asleep for 10 minutes: the link doesn't open, a new check runs, then it does (3.6)", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Tunde");
  await today(page);
  await openRow(page, name);
  const send = rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" });
  await expect(send).toBeVisible();
  // The phone's clock went on while its timers didn't.
  await page.evaluate(() => {
    const real = Date.now;
    Date.now = () => real() + 600_000;
  });
  const checked = page.waitForResponse((res) => res.url().includes("/daily-list/buyers/"));
  await send.click();
  await checked;
  expect(await linksOpened(page)).toEqual([]);
  await expect(sheet(page)).toHaveCount(0);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  expect(await linksOpened(page)).toHaveLength(1);
});

test("marked not to be contacted while the row is open: said at once, and the question stays", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Grace");
  await today(page);
  await openRow(page, name);
  const send = rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" });
  await expect(send).toBeVisible();
  await page.route("**/messages/opened", (route) =>
    route.fulfill({ status: 409, contentType: "application/json", headers: { "access-control-allow-origin": E2E.appUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify({ message: "conflict", description: "This buyer has just been marked not to be contacted. Please don't send it.", data: null }) })
  );
  await send.click();
  await expect(page.getByText("This buyer has just been marked not to be contacted. Please don't send it.").filter(visible)).toBeVisible();
  await sheet(page).getByRole("button", { name: "Not sent" }).click();
});

test("an account number is pointed out before sending; too long can't be sent", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Musa");
  await today(page);
  await openRow(page, name);
  const row = rowOf(page, name);
  const box = row.getByLabel("Message", { exact: true });
  await box.fill("Pay to 0123456789 today");
  await expect(row.getByText(/^0123456789 looks like an account/)).toBeVisible();
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toHaveCount(0);
  await row.getByRole("button", { name: "Remove it" }).click();
  await expect(box).toHaveValue("Pay to today");
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toBeVisible();
  await box.fill("a".repeat(1001));
  await expect(row.getByText(/1,001 characters long/)).toBeVisible();
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toHaveCount(0);
  await box.fill(" ");
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toHaveCount(0);
});

test("SMS says NGN and how many; the kind and language change the words; typing isn't lost to a fresh check", async ({ page }) => {
  const { name, e164 } = await buyerWithCall(page, "Kemi", { preferredChannel: "sms" });
  await today(page);
  await openRow(page, name);
  const row = rowOf(page, name);
  const box = row.getByLabel("Message", { exact: true });
  await row.getByLabel("Language").selectOption("pcm");
  await expect(box).toHaveValue(/^Good day Kemi, na /);
  await row.getByLabel("About").selectOption("first_contact");
  await expect(box).toHaveValue(/Which kind property you dey find\?$/);
  await box.fill("₦500,000 abeg");
  await expect(row.getByText("This will be sent as 1 SMS.")).toBeVisible();
  const checked = page.waitForResponse((res) => res.url().includes("/daily-list/buyers/"));
  await page.waitForTimeout(1100);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await checked;
  await expect(box).toHaveValue("₦500,000 abeg");
  await row.getByRole("link", { name: "Send by SMS" }).click();
  expect(await linksOpened(page)).toEqual([`sms:${e164}?body=${encodeURIComponent("NGN 500,000 abeg")}`]);
  await sheet(page).getByRole("button", { name: "Not sent" }).click();
});

test("a no-show offers its message at once; Not now goes on", async ({ page }) => {
  const { name, id } = await buyerWithCall(page, "Sade", { nextAction: undefined, nextActionAt: undefined });
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estates[0].id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  await today(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByRole("button", { name: "No-show" }).click();
  await expect(rowOf(page, name).getByLabel("Message", { exact: true })).toHaveValue(/We missed you at the inspection of /);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  // The follow-up saved with the no-show is kept.
  await expect(sheet(page).getByRole("radio", { name: /^Keep .+: Agree a new inspection day$/ })).toBeChecked();
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  expect((await messagesOf(page, id))[0].message.purpose).toBe("after_no_show");
});

test("from the buyer's page: send, see it on the timeline as drafted, and take it back", async ({ page }) => {
  const { id, name } = await buyerWithCall(page, "Bola");
  await page.goto(`/buyers/${id}`);
  await page.getByRole("button", { name: "Write a message" }).filter(visible).click();
  await page.getByRole("link", { name: "Send in WhatsApp" }).filter(visible).click();
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  const timeline = page.getByRole("region", { name: "Timeline" }).filter(visible);
  await expect(timeline.getByText("WhatsApp · Follow-up · as drafted")).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await timeline.getByRole("button", { name: "I didn't send this" }).click();
  await expect(timeline.getByText(/^Not sent \(corrected by /)).toBeVisible();
  await expect(timeline.getByText(/^Good day Bola/)).toBeVisible();
  await expect(timeline.getByRole("button", { name: "I didn't send this" })).toHaveCount(0);
  expect((await buyerNow(page, id)).nextAction).toBe("Ring");
  expect(name).toBeTruthy();
});

test("signing out takes the phone's copy away", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Uche");
  await today(page);
  await openRow(page, name);
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("estapath_open_messages"))).toContain(name);
  // Answered from another device: the server has nothing left to ask, the
  // phone still has its copy.
  const { questions } = (await (await page.request.get(api("/daily-list"))).json()).data;
  await write(page.request, "post", `/buyers/${questions[0].buyer.id}/messages/answer`, { key: questions[0].key, answer: "not_sent" });
  await sheet(page).getByRole("button", { name: "Close" }).click();
  await clickSignOut(page);
  await expect(page).toHaveURL(/\/sign-in/);
  expect(await page.evaluate(() => localStorage.getItem("estapath_open_messages"))).toBeNull();
});

// A QA buyer who bought a plot 10 days ago and hasn't paid the deposit.
const owingBuyer = async (page: Page, owner: APIRequestContext, word: string) => {
  const buyer = await buyerWithCall(page, word, { nextAction: undefined, nextActionAt: undefined });
  const estates = (await (await owner.get(api("/estates"))).json()).data.estates as { id: string }[];
  let unitId: string | undefined;
  for (const estate of [...estates].reverse()) {
    const { units } = (await (await owner.get(api(`/units?estateId=${estate.id}`))).json()).data as { units: { id: string; status: string }[] };
    unitId = units.find((unit) => unit.status === "available")?.id;
    if (unitId) break;
  }
  expect(unitId, "an available plot for the QA sale").toBeTruthy();
  const day = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10);
  const terms = { depositType: "fixed", depositMinor: 50_000_050, instalmentCount: 3, instalmentAmountRule: "equal_split" };
  await write(owner, "post", "/sales", { buyerId: buyer.id, unitId, saleDate: day(-10), firstDueDate: day(30), terms });
  return buyer;
};

test("an instalment reminder shows the figure to the kobo; a pause with a day and a reason stops it", async ({ page, browser }) => {
  const office = await browser.newContext();
  const ownerPage = await office.newPage();
  await signIn(ownerPage, SEEDED.owner);
  await expect(ownerPage).toHaveURL(/\/dashboard/);
  const { id, name } = await owingBuyer(page, ownerPage.request, "Ife");
  await office.close();

  await page.goto(`/buyers/${id}`);
  const reminders = page.getByRole("switch", { name: "Payment reminders" }).filter(visible);
  if ((await reminders.getAttribute("aria-checked")) === "false") await reminders.click();
  await expect(reminders).toHaveAttribute("aria-checked", "true");
  await today(page);
  await openRow(page, name);
  await expect(rowOf(page, name).getByLabel("Message", { exact: true })).toHaveValue(/Our records show ₦500,000\.50 for /);

  await page.goto(`/buyers/${id}`);
  await page.getByRole("button", { name: "Pause reminders until a day" }).filter(visible).click();
  await page.getByRole("button", { name: "Pause", exact: true }).filter(visible).click();
  await expect(page.getByText("Please choose a day after today.").filter(visible)).toBeVisible();
  await page.getByLabel("Pause until").filter(visible).fill(new Date(Date.now() + 5 * DAY_MS).toISOString().slice(0, 10));
  await page.getByLabel("Why").filter(visible).fill("Travelling");
  await page.getByRole("button", { name: "Pause", exact: true }).filter(visible).click();
  await expect(page.getByText(/^Paused until .+: Travelling$/).filter(visible)).toBeVisible();
  await today(page);
  await openRow(page, name);
  await expect(rowOf(page, name)).toContainText(/Paused until \d+ \w{3}: Travelling/);
  await expect(rowOf(page, name).getByLabel("Message", { exact: true })).toHaveCount(0);

  await page.goto(`/buyers/${id}`);
  await page.getByRole("button", { name: "Start reminders again" }).filter(visible).click();
  await expect(page.getByRole("button", { name: "Pause reminders until a day" }).filter(visible)).toBeVisible();
});
