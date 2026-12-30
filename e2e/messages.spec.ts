import crypto from "crypto";
import { APIRequestContext, BrowserContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { clippedChoices } from "./design/checks";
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
// Until the AI has answered, and a moment more: words that have just changed
// can't be sent by a tap already on its way (15 §10).
const worded = async (page: Page) => {
  const box = page.getByLabel("Message", { exact: true }).filter(visible);
  if (!(await box.count())) return;
  await expect(page.getByText("Improving the wording…").filter(visible)).toHaveCount(0);
  await page.waitForTimeout(650);
};
// The AI has nothing to offer: the plain message stands.
const plainOnly = (page: Page) =>
  page.route("**/message-drafts", (route) =>
    route.request().method() === "OPTIONS"
      ? route.continue()
      : route.fulfill({ status: 201, contentType: "application/json", headers: { "access-control-allow-origin": E2E.appUrl, "access-control-allow-credentials": "true" }, body: JSON.stringify({ message: "success", description: "The plain message stands.", data: { draft: null } }) })
  );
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
  await worded(page);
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
  // Getting ready, not what is tested: on a busy machine the password check
  // alone took 4.4 s of the usual 5. Page speed is measured in npm run perf.
  await expect(page.getByRole("heading", { level: 1 }).filter(visible)).toHaveText(greeting(), { timeout: 15_000 });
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
  await expect(box).toHaveValue(/^Good day Chidi, \S+ here from /);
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
  expect(message).toMatchObject({ body: words, channel: "whatsapp", purpose: "follow_up", edited: true, draftSource: "ai", status: "logged_by_rep" });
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
  // Answered here: "opened" may still be on its way when the clean-up looks.
  await sheet(page).getByRole("button", { name: "Not sent" }).click();
  await expect(sheet(page)).toHaveCount(0);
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
  await plainOnly(page);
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

test("on a phone the About and Language boxes show their words whole", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Uche");
  await plainOnly(page);
  await today(page);
  await openRow(page, name);
  await expect(rowOf(page, name).getByLabel("About")).toBeVisible();
  expect(await clippedChoices(page)).toEqual([]);
});

test("a no-show offers its message at once; Not now goes on", async ({ page }) => {
  const { name, id } = await buyerWithCall(page, "Sade", { nextAction: undefined, nextActionAt: undefined });
  await plainOnly(page);
  // The seeded estate, not the first one: in a full run that is another test's
  // "Cedar 1798311675164", and its 13 digits are rightly pointed out.
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  const estate = estates.find((one: { name: string }) => one.name === "Palm Grove Estate");
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estate.id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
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

test("after a no-show the words from before the visit can't be sent while the new ones are on their way", async ({ page }) => {
  const { name, id } = await buyerWithCall(page, "Halima", { nextAction: undefined, nextActionAt: undefined });
  await plainOnly(page);
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  const estate = estates.find((one: { name: string }) => one.name === "Palm Grove Estate");
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estate.id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  // A slow phone: the message about the no-show is held until it is let go.
  let letGo = () => {};
  const waiting = new Promise<void>((resolve) => (letGo = resolve));
  await page.route(/\/daily-list\/buyers\/.+purpose=after_no_show/, async (route) => {
    await waiting;
    await route.continue().catch(() => undefined);
  });
  await today(page);
  await openRow(page, name);
  const row = rowOf(page, name);
  await row.getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByRole("button", { name: "No-show" }).click();
  await expect(row.getByText(`Send ${name} a message about it?`)).toBeVisible();
  await expect(row.getByLabel("Message", { exact: true })).toHaveCount(0);
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toHaveCount(0);
  await expect(row.getByRole("button", { name: "Not now" })).toBeVisible();
  // The network fails instead: said, with a way to try again; still no old words.
  await page.context().setOffline(true);
  letGo();
  await expect(row.getByRole("button", { name: "Check again" })).toBeVisible();
  // One button for it, not two that do the same (28 December 2026).
  await expect(row.getByRole("alert")).toBeVisible();
  await expect(row.getByRole("button", { name: /again/i })).toHaveCount(1);
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toHaveCount(0);
  await page.context().setOffline(false);
  await row.getByRole("button", { name: "Check again" }).click();
  await expect(row.getByLabel("Message", { exact: true })).toHaveValue(/We missed you at the inspection of /);
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toBeVisible();
});

test("from the buyer's page: send, see on the timeline whose words they were, and take it back", async ({ page }) => {
  const { id, name } = await buyerWithCall(page, "Bola");
  await page.goto(`/buyers/${id}`);
  await page.getByRole("button", { name: "Write a message" }).filter(visible).click();
  await expect(page.getByLabel("Message", { exact: true }).filter(visible)).toBeVisible();
  await worded(page);
  await page.getByRole("link", { name: "Send in WhatsApp" }).filter(visible).click();
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  const timeline = page.getByRole("region", { name: "Timeline" }).filter(visible);
  await expect(timeline.getByText("WhatsApp · Follow-up · Estapath AI's wording")).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await timeline.getByRole("button", { name: "I didn't send this" }).click();
  await expect(timeline.getByText(/^Not sent \(corrected by /)).toBeVisible();
  await expect(timeline.getByText(/^Good day Bola/)).toBeVisible();
  await expect(timeline.getByRole("button", { name: "I didn't send this" })).toHaveCount(0);
  expect((await buyerNow(page, id)).nextAction).toBe("Ring");
  expect(name).toBeTruthy();
});

test("the buyer's page leaves the message box's scripts until it is asked for", async ({ page: rep, browser }) => {
  const { id } = await buyerWithCall(rep, "Kunle");
  const page = await (await browser.newContext()).newPage();
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1 }).filter(visible)).toHaveText(greeting(), { timeout: 15_000 });
  await page.waitForLoadState("networkidle");
  // What is fetched ahead for the menu is held back: Today uses the box too,
  // and this counts what the buyer's own page brings.
  await page.route("**/*", (route) => (route.request().headers()["next-router-prefetch"] ? route.abort() : route.fallback()));
  // Scripts holding the box's own code: a class only MessagePanel uses.
  let boxScripts = 0;
  const reading: Promise<void>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() !== "script") return;
    reading.push(response.text().then((code) => void (code.includes("field-sizing-content max-h-80") && boxScripts++), () => undefined));
  });
  await page.goto(`/buyers/${id}`);
  const write = page.getByRole("button", { name: "Write a message" }).filter(visible);
  await expect(write).toBeEnabled();
  await page.waitForLoadState("networkidle");
  await Promise.all(reading);
  // 13.8 KB, about 0.2 s of a phone's first visit on slow 3G (doc 10 §8.16).
  expect(boxScripts, "before the tap").toBe(0);
  await write.click();
  await expect(page.getByLabel("Message", { exact: true }).filter(visible)).toBeVisible();
  await Promise.all(reading);
  expect(boxScripts, "after the tap").toBeGreaterThan(0);
  await page.context().close();
});

test("Write a message tapped while offline says so, and works once back online", async ({ page, context }) => {
  const { id } = await buyerWithCall(page, "Halima");
  await page.goto(`/buyers/${id}`);
  const write = page.getByRole("button", { name: "Write a message" }).filter(visible);
  await expect(write).toBeEnabled();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await write.click();
  await expect(page.getByText("Network error. Please check your internet connection.").filter(visible)).toBeVisible();
  // The page is still there, with its button.
  await expect(write).toBeVisible();
  await context.setOffline(false);
  await write.click();
  await expect(page.getByLabel("Message", { exact: true }).filter(visible)).toBeVisible();
});

test("signing out takes the phone's copy away", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Uche");
  await today(page);
  await openRow(page, name);
  // The sheet opens before the server has noted the question.
  const noted = page.waitForResponse((res) => res.url().endsWith("/messages/opened") && res.request().method() === "POST");
  await rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" }).click();
  await expect(sheet(page)).toBeVisible();
  await noted;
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
  await plainOnly(page);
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

// Phase 6 slice 4 (15 §10): Estapath AI's wording.
const AI_LINE = "Estapath AI's wording. Read it before you send it.";
const held = async (page: Page, forMs: number) =>
  page.route("**/message-drafts", async (route) => {
    if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, forMs));
    await route.continue().catch(() => undefined);
  });
const openUnworded = async (page: Page, name: string) => {
  const button = rowOf(page, name).getByRole("button", { expanded: false }).first();
  if (await button.count()) await button.click();
  await expect(rowOf(page, name).getByLabel("Message", { exact: true })).toBeVisible();
};

test("the plain message is there at once; the AI's words take its place and are what is sent", async ({ page }) => {
  const { id, name } = await buyerWithCall(page, "Amaka", { nextActionAt: new Date(Date.now() - 300 * DAY_MS).toISOString() });
  await held(page, 1500);
  await today(page);
  await openUnworded(page, name);
  const row = rowOf(page, name);
  const box = row.getByLabel("Message", { exact: true });
  await expect(row.getByText("Improving the wording…")).toBeVisible();
  await expect(box).toHaveValue(/^Good day Amaka, this is /);
  await expect(row.getByRole("link", { name: "Send in WhatsApp" })).toBeVisible();
  // A tap in the moment the words change opens nothing.
  await box.evaluate((area: HTMLTextAreaElement) => {
    const first = area.value;
    const timer = setInterval(() => {
      if (area.value === first) return;
      clearInterval(timer);
      [...area.closest("li")!.querySelectorAll("a")].find((link) => link.textContent === "Send in WhatsApp")!.click();
      sessionStorage.setItem("qa_tapped", "yes");
    }, 5);
  });
  await expect(row.getByText(AI_LINE)).toBeVisible();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("qa_tapped"))).toBe("yes");
  expect(await linksOpened(page)).toEqual([]);
  await expect(sheet(page)).toHaveCount(0);
  await worded(page);
  const words = await box.inputValue();
  expect(words).toMatch(/^Good day Amaka, \S+ here from /);
  await row.getByRole("link", { name: "Send in WhatsApp" }).click();
  expect((await linksOpened(page))[0]).toContain(encodeURIComponent(words));
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  expect((await messagesOf(page, id))[0].message).toMatchObject({ body: words, draftSource: "ai", edited: false });
});

// Walkthrough step 83.13 of Phase 7, replayed: a no-show is recorded, its
// message comes, and the AI's words take its place under the finger.
test("after a no-show the words change under the finger: Send and Copy are off and say so, then work again", async ({ page }) => {
  const { name, id } = await buyerWithCall(page, "Sade", { nextAction: undefined, nextActionAt: undefined });
  const { estates } = (await (await page.request.get(api("/estates"))).json()).data;
  const estate = estates.find((one: { name: string }) => one.name === "Palm Grove Estate");
  await write(page.request, "post", "/inspections", { buyerId: id, estateId: estate.id, type: "physical", scheduledAt: new Date(Date.now() - 2 * DAY_MS).toISOString() });
  const told: string[] = [];
  page.on("request", (request) => void (request.method() === "POST" && request.url().endsWith("/messages/opened") && told.push(request.url())));
  await today(page);
  await openRow(page, name);
  await held(page, 1500);
  const row = rowOf(page, name);
  await row.getByRole("button", { name: "How did it go?", exact: true }).click();
  await sheet(page).getByRole("button", { name: "No-show" }).click();
  const box = row.getByLabel("Message", { exact: true });
  await expect(box).toHaveValue(/We missed you at the inspection of /);
  // In the page itself: a tap sent from the test could miss the 0.6 s.
  const seen = await box.evaluate(async (area: HTMLTextAreaElement) => {
    const item = area.closest("li")!;
    const named = (words: string) => [...item.querySelectorAll<HTMLElement>("a, button")].find((one) => one.textContent === words)!;
    const off = (one: HTMLElement) => (one instanceof HTMLButtonElement ? one.disabled : one.getAttribute("aria-disabled") === "true" && !one.hasAttribute("href"));
    const frame = () => new Promise(requestAnimationFrame);
    const first = area.value;
    while (area.value === first) await frame();
    const changedAt = performance.now();
    const send = named("Send in WhatsApp");
    const copy = named("Copy the words");
    const during = {
      sendOff: off(send),
      copyOff: off(copy),
      looksOff: [send, copy].map((one) => Number(getComputedStyle(one).opacity) < 1),
      said: [...item.querySelectorAll("[role=status]")].map((one) => one.textContent).join(" "),
    };
    send.click();
    copy.click();
    await frame();
    const asked = document.querySelectorAll("[role=dialog]").length;
    const opened = sessionStorage.getItem("qa_links");
    while (off(named("Send in WhatsApp")) && performance.now() - changedAt < 5000) await frame();
    const offFor = performance.now() - changedAt;
    named("Send in WhatsApp").click();
    return { during, asked, opened, offFor };
  });
  expect(seen.during).toMatchObject({ sendOff: true, copyOff: true, looksOff: [true, true] });
  expect(seen.during.said).toContain("The words have changed.");
  // The taps inside the 0.6 s: no link, no question.
  expect(seen.opened).toBeNull();
  expect(seen.asked).toBe(0);
  expect(seen.offFor).toBeGreaterThan(500);
  expect(seen.offFor).toBeLessThan(1500);
  // The tap just after: one link, one question, the words on the page.
  await expect(sheet(page).getByRole("button", { name: "Yes, I sent it" })).toBeVisible();
  const links = await linksOpened(page);
  expect(links).toHaveLength(1);
  expect(links[0]).toContain(encodeURIComponent(await box.inputValue()));
  await expect.poll(() => told.length).toBe(1);
});

test("words the rep has begun stay; the AI's are a tap away, and theirs come back", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Zara", { nextActionAt: new Date(Date.now() - 301 * DAY_MS).toISOString() });
  await held(page, 1500);
  await today(page);
  await openUnworded(page, name);
  const row = rowOf(page, name);
  const box = row.getByLabel("Message", { exact: true });
  await box.fill("My own words");
  await row.getByRole("button", { name: "See Estapath AI's wording" }).click();
  await expect(box).toHaveValue(/^Good day Zara, \S+ here from /);
  await expect(row.getByText(AI_LINE)).toBeVisible();
  await row.getByRole("button", { name: "Put my words back" }).click();
  await expect(box).toHaveValue("My own words");
  await expect(row.getByText(AI_LINE)).toHaveCount(0);
});

test("only a cursor in the box keeps the words too; the plain message can be taken back", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Ngozi", { nextActionAt: new Date(Date.now() - 302 * DAY_MS).toISOString() });
  await held(page, 1200);
  await today(page);
  await openUnworded(page, name);
  const row = rowOf(page, name);
  const box = row.getByLabel("Message", { exact: true });
  await box.click();
  await row.getByRole("button", { name: "See Estapath AI's wording" }).click();
  await row.getByRole("button", { name: "Use the plain message" }).click();
  await expect(box).toHaveValue(/^Good day Ngozi, this is /);
});

test("the AI is down: the plain message stands, says so, and can be sent", async ({ page }) => {
  const { id, name } = await buyerWithCall(page, "Dayo", { nextAction: "Ring FAKE-AI-UNAVAILABLE" });
  await today(page);
  await openRow(page, name);
  const row = rowOf(page, name);
  await expect(row.getByText("Estapath AI's wording isn't available now.")).toBeVisible();
  await expect(row.getByLabel("Message", { exact: true })).toHaveValue(/^Good day Dayo, this is /);
  await row.getByRole("link", { name: "Send in WhatsApp" }).click();
  await sheet(page).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(rowOf(page, name)).toHaveCount(0);
  expect((await messagesOf(page, id))[0].message).toMatchObject({ draftSource: "template", edited: false });
});

test("after 8 seconds the page stops waiting; a late answer is only offered", async ({ page }) => {
  const { name } = await buyerWithCall(page, "Kunle", { nextActionAt: new Date(Date.now() - 303 * DAY_MS).toISOString() });
  await held(page, 9500);
  await today(page);
  await openUnworded(page, name);
  const row = rowOf(page, name);
  await expect(row.getByText("Estapath AI's wording isn't available now.")).toBeVisible({ timeout: 10_000 });
  await expect(row.getByLabel("Message", { exact: true })).toHaveValue(/^Good day Kunle, this is /);
  await expect(row.getByRole("button", { name: "See Estapath AI's wording" })).toBeVisible({ timeout: 10_000 });
  await expect(row.getByLabel("Message", { exact: true })).toHaveValue(/^Good day Kunle, this is /);
});

test("the next row's wording is asked for while this one is read", async ({ page }) => {
  // The two oldest follow-ups on the list, one after the other.
  const first = await buyerWithCall(page, "Oldest", { nextActionAt: new Date(Date.now() - 401 * DAY_MS).toISOString() });
  const second = await buyerWithCall(page, "Older", { nextActionAt: new Date(Date.now() - 400 * DAY_MS).toISOString() });
  const asked: string[] = [];
  page.on("request", (request) => request.method() === "POST" && request.url().endsWith("/message-drafts") && asked.push(request.url().split("/").at(-2)!));
  await today(page);
  await openRow(page, first.name);
  await expect.poll(() => asked).toContain(second.id);
  expect(asked.filter((id) => id === second.id)).toHaveLength(1);
});
