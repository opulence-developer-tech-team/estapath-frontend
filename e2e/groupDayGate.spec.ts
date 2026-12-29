import crypto from "crypto";
import { expect, Locator, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, greeting, SEEDED, signIn } from "./helpers";
import { clickSignOut } from "./signOut";

dropReadsAtEnd(test);

// 17 §B4, slice 7b.7: at the gate. Marks, undo, no signal, somebody who isn't
// on the list, who can mark everyone, and closing.

const TIMEZONE = "Africa/Lagos";
const lagosNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: TIMEZONE, dateStyle: "short", timeStyle: "short" }).format(new Date()).replace(" ", "T");
const seen = (page: Page, text: string | RegExp) => page.getByText(text).filter({ visible: true });

const enter = async (page: Page, who: string) => {
  await signIn(page, who);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};
const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Facebook" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};
// A day that is on now, with these buyers on it.
const dayWith = async (page: Page, names: string[]) => {
  for (const name of names) await addBuyer(page, name);
  await page.goto("/inspections/days/new");
  await page.getByLabel("Estate", { exact: true }).selectOption({ label: "Palm Grove Estate" });
  await page.getByLabel("Date and start time").fill(lagosNow());
  await page.getByLabel("Where to meet").fill("QA estate gate");
  await expect(page.getByLabel("Person in charge").getByRole("option")).not.toHaveCount(1);
  await page.getByLabel("Person in charge").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save group day" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Group day at Palm Grove Estate" })).toBeVisible();
  const day = new URL(page.url()).pathname;
  await page.goto(`${day}/add`);
  for (const name of names) {
    await page.getByLabel("Find a buyer").fill(name);
    await page.getByRole("checkbox", { name: new RegExp(name) }).check();
  }
  await page.getByRole("button", { name: /^Add \d+ buyers?$/ }).click();
  await expect(seen(page, `${names.length} of ${names.length} added.`)).toBeVisible();
  await page.goto(day);
  return day;
};
const row = (page: Page, name: string) => page.getByRole("list", { name: /^(Your buyers|Buyers)$/ }).getByRole("listitem").filter({ hasText: name });

test("one tap marks, undo puts it back, and closing asks about the rest", async ({ page }) => {
  test.setTimeout(150_000);
  await enter(page, SEEDED.owner);
  const run = Date.now();
  const [kola, lami, sani] = ["Kola", "Lami", "Sani"].map((name) => `${name} Gate ${run}`);
  await dayWith(page, [kola, lami, sani]);
  // On the day itself nothing is late.
  await expect(seen(page, "Today").first()).toBeVisible();
  await expect(seen(page, "Still to close")).toHaveCount(0);

  await page.getByRole("button", { name: `Came: ${kola}` }).click();
  await expect(seen(page, `${kola}: saved.`)).toBeVisible();
  await expect(row(page, kola)).toContainText("Came");
  await page.getByRole("button", { name: `Didn't come: ${lami}` }).click();
  await expect(row(page, lami)).toContainText("Didn't come");
  await page.getByRole("button", { name: `Undo the mark on ${lami}` }).click();
  await expect(page.getByRole("button", { name: `Came: ${lami}` })).toBeVisible();
  await page.getByRole("button", { name: `Came: ${lami}` }).click();
  await expect(row(page, lami)).toContainText("Came");

  const figures = page.getByRole("region", { name: "This day in numbers" });
  await expect(figures).toContainText("Of the 2 who came, 0 have bought since.");
  await page.getByRole("button", { name: "Close the day" }).click();
  const sheet = page.getByRole("dialog", { name: "Close this group day?" });
  await expect(sheet.getByText("1 buyer isn't marked.")).toBeVisible();
  await sheet.getByRole("button", { name: `Mark this 1 as "Didn't come"` }).click();
  await expect(row(page, sani)).toContainText("Didn't come");
  await expect(page.getByRole("button", { name: `Undo the mark on ${sani}` })).toHaveCount(0);
  await page.getByRole("button", { name: "Open it again" }).click();
  await expect(page.getByRole("button", { name: `Undo the mark on ${sani}` })).toBeVisible();
});

test("no signal: the tap is kept, survives the page closing, says saved only after the answer, and signing out asks first", async ({ page, context }) => {
  test.setTimeout(150_000);
  await enter(page, SEEDED.owner);
  const run = Date.now();
  const [ada, bola] = ["Ada", "Bola"].map((name) => `${name} Offline ${run}`);
  const day = await dayWith(page, [ada, bola]);
  await expect(page.getByRole("button", { name: `Came: ${ada}` })).toBeEnabled();

  await context.setOffline(true);
  await page.getByRole("button", { name: `Came: ${ada}` }).click();
  await expect(row(page, ada)).toContainText("Came. Waiting to be saved");
  await expect(seen(page, /^1 mark is waiting to be saved\./)).toBeVisible();
  // Only ids, the mark and the time are on the phone: no name, no number.
  const kept = await page.evaluate(() => localStorage.getItem("estapath.waitingMarks"));
  expect(kept).not.toContain(ada);
  expect(Object.keys(JSON.parse(kept!)[0]).sort()).toEqual(["buyerId", "dayId", "key", "mark", "seen", "tappedAt", "userId"]);
  await context.setOffline(false);
  await expect(row(page, ada)).not.toContainText("Waiting to be saved", { timeout: 20_000 });
  await expect(seen(page, `${ada}: saved.`)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("estapath.waitingMarks"))).toBeNull();

  // The page closed with one waiting: sent when it is opened again. The
  // service is down, not the network, so that the page can open.
  await page.route("**/marks", (route) => route.abort());
  await page.getByRole("button", { name: `Didn't come: ${bola}` }).click();
  await expect(row(page, bola)).toContainText("Didn't come. Waiting to be saved");
  // Signing out would delete it: asked first, and "no" keeps everything.
  await page.goto("/inspections");
  page.once("dialog", (dialog) => {
    expect(dialog.message()).toBe("Marks from a group day are waiting on this phone. If you sign out they are deleted. Sign out?");
    void dialog.dismiss();
  });
  await clickSignOut(page);
  await expect(page.getByRole("heading", { level: 1, name: "Inspections" })).toBeVisible();
  await page.unroute("**/marks");
  await page.goto(day);
  await expect(row(page, bola)).not.toContainText("Waiting to be saved");
  await expect(row(page, bola)).toContainText("Didn't come");

  // Yes deletes them.
  await page.route("**/marks", (route) => route.abort());
  await page.getByRole("button", { name: `Undo the mark on ${bola}` }).click();
  await page.getByRole("button", { name: `Came: ${bola}` }).click();
  await expect(row(page, bola)).toContainText("Waiting to be saved");
  page.once("dialog", (dialog) => void dialog.accept());
  await clickSignOut(page);
  await expect(page).toHaveURL(/sign-in/);
  expect(await page.evaluate(() => localStorage.getItem("estapath.waitingMarks"))).toBeNull();
});

test("somebody else marked first: the question; and a mark that can't be saved stays until it is read", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await enter(page, SEEDED.owner);
  const name = `Kola First ${Date.now()}`;
  const day = await dayWith(page, [name]);
  // Another phone: a second tab would share this one's waiting marks.
  const phone = await browser.newContext();
  const other = await phone.newPage();
  await enter(other, SEEDED.owner);
  await other.goto(day);
  await other.getByRole("button", { name: `Came: ${name}` }).click();
  await expect(seen(other, `${name}: saved.`)).toBeVisible();

  await page.getByRole("button", { name: `Didn't come: ${name}` }).click();
  const question = page.getByRole("dialog", { name: "Somebody marked them first" });
  await expect(question.getByText(new RegExp(`marked ${name} as Came at \\d\\d:\\d\\d\\. Change it\\?`))).toBeVisible();
  await question.getByRole("button", { name: "Leave it as it is" }).click();
  await expect(row(page, name)).toContainText("Came");
  await page.getByRole("button", { name: `Undo the mark on ${name}` }).click();

  // A tap the server refuses: kept on the phone for over 48 hours.
  await phone.close();
  await page.route("**/marks", (route) => route.abort());
  await page.getByRole("button", { name: `Came: ${name}` }).click();
  await expect(row(page, name)).toContainText("Waiting to be saved");
  await page.evaluate(() => {
    const [mark] = JSON.parse(localStorage.getItem("estapath.waitingMarks")!);
    localStorage.setItem("estapath.waitingMarks", JSON.stringify([{ ...mark, tappedAt: mark.tappedAt - 49 * 3_600_000 }]));
  });
  await page.unroute("**/marks");
  await page.goto(day);
  const alert = page.getByRole("alert").filter({ hasText: "Not saved" });
  await expect(alert).toContainText(name);
  await alert.getByRole("button", { name: "OK, I have read this" }).click();
  await expect(alert).toHaveCount(0);
});

test("someone else came: a new person, and another rep's buyer named only with the gate list", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await enter(page, SEEDED.owner);
  const run = Date.now();
  const listed = `Listed Gate ${run}`;
  const day = await dayWith(page, [listed]);
  // A buyer of the Owner's, not on the day, whose number we know.
  const hidden = `Hidden Gate ${run}`;
  const number = `0805${String(run).slice(-7)}`;
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(hidden);
  await page.getByLabel("Phone number").fill(number);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Facebook" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name: hidden })).toBeVisible();

  const context = await browser.newContext();
  const rep = await context.newPage();
  await enter(rep, SEEDED.rep);
  await rep.goto(day);
  await expect(seen(rep, listed)).toHaveCount(0);
  await rep.getByRole("button", { name: "Someone else came" }).click();
  const sheet = rep.getByRole("dialog", { name: "Someone else came" });
  await sheet.getByLabel("Phone number").fill(number);
  await sheet.getByRole("button", { name: "Look them up" }).click();
  await expect(sheet.getByRole("status")).toContainText("This number belongs to");
  await expect(sheet).not.toContainText(hidden);
  await sheet.getByRole("button", { name: "Try another number" }).click();
  await sheet.getByLabel("Phone number").fill(`0807${String(run).slice(-7)}`);
  await sheet.getByRole("button", { name: "Look them up" }).click();
  await expect(sheet.getByLabel("How did they hear about us?")).toHaveValue("walk_in");
  const peju = `Peju Gate ${run}`;
  await sheet.getByLabel("Full name").fill(peju);
  await sheet.getByLabel("How many come with them?").selectOption("1");
  await sheet.getByRole("button", { name: "Add them as Came" }).click();
  await expect(row(rep, peju)).toContainText("Came without a booking");
  // Undone: off the day, and the buyer stays.
  await rep.getByRole("button", { name: `Undo the mark on ${peju}` }).click();
  await expect(seen(rep, `${peju} is off the day. They stay in your list of buyers.`)).toBeVisible();
  await expect(row(rep, peju)).toHaveCount(0);

  // The Owner lets this rep mark everyone, on this day only.
  await page.goto(day);
  await page.getByRole("button", { name: "Who can mark everyone" }).click();
  const gate = page.getByRole("dialog", { name: "Who can mark everyone" });
  const option = gate.getByRole("option", { name: /^Tunde / });
  await expect(option).toHaveCount(1);
  const tunde = (await option.textContent())!;
  await gate.getByLabel("Who can mark everyone").selectOption({ label: tunde });
  await gate.getByRole("button", { name: "Save" }).click();
  await expect(seen(page, `${tunde} can mark everyone`)).toBeVisible();
  await rep.goto(day);
  await expect(row(rep, listed)).toContainText(/Phone ends in \d{3}/);
  await rep.getByRole("button", { name: `Came: ${listed}` }).click();
  await expect(seen(rep, `${listed}: saved.`)).toBeVisible();
  await context.close();
});

test("undo while the mark is still on its way takes it back at the server too", async ({ page }) => {
  await enter(page, SEEDED.owner);
  const name = `Musa Quick ${Date.now()}`;
  await dayWith(page, [name]);
  // The server saves the mark, and its answer is slow to come back.
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  let isSaved = false;
  await page.route("**/marks", async (route) => {
    const answer = await route.fetch();
    isSaved = true;
    await held;
    await route.fulfill({ response: answer });
  });
  await page.getByRole("button", { name: `Came: ${name}` }).click();
  await expect.poll(() => isSaved).toBe(true);
  await page.getByRole("button", { name: `Undo the mark on ${name}` }).click();
  const read = page.waitForResponse((res) => res.request().method() === "GET" && /\/api\/v1\/inspection-days\/[a-f0-9]{24}$/.test(new URL(res.url()).pathname));
  letGo();
  const { data } = await (await read).json();
  expect(data.buyers.map((buyer: { status: string }) => buyer.status)).toEqual(["scheduled"]);
  await expect(page.getByRole("button", { name: `Came: ${name}` })).toBeVisible();
});

// 29 December 2026: on a phone the first "Came" was about 1,300 px down, under
// the day's details and its figures. A queue is waiting while the page is read.
test("while marking is open the list comes first: Came is on the screen without scrolling; before and after, the page is as it was", async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page, SEEDED.owner);
  const { request } = page;
  const write = async (route: string, data: unknown) => {
    const res = await request.post(`${E2E.apiUrl}/api/v1${route}`, { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
    expect(res.ok(), await res.text()).toBeTruthy();
    return (await res.json()).data;
  };
  const read = async (route: string) => (await (await request.get(`${E2E.apiUrl}/api/v1${route}`)).json()).data;
  const estateId = (await read("/estates")).estates[0].id;
  const inChargeUserId = (await read("/auth/me")).user.id;
  const dayAt = async (startsAt: Date) => (await write("/inspection-days", { estateId, startsAt: startsAt.toISOString(), meetingPoint: "QA estate gate", inChargeUserId, seats: 60, note: "Bring the layout plan and two umbrellas." })).day.id as string;

  // Eight, so that the list has its own search too.
  const run = Date.now();
  const buyers: { buyerId: string }[] = [];
  for (let n = 1; n <= 8; n++) {
    const { buyer } = await write("/buyers", { name: `Queue ${n} Gate ${run}`, phone: `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`, source: "whatsapp", confirmSimilar: true, assignedUserId: inChargeUserId });
    buyers.push({ buyerId: buyer.id });
  }
  const today = await dayAt(new Date());
  await write(`/inspection-days/${today}/buyers`, { buyers });
  const later = await dayAt(new Date(Date.now() + 5 * 86_400_000));

  const list = page.getByRole("list", { name: "Buyers", exact: true });
  const details = page.getByRole("region", { name: "Group days", exact: true });
  const top = async (part: Locator) => (await part.filter({ visible: true }).first().boundingBox())!.y;
  const inOrder = async (...parts: Locator[]) => {
    const tops: number[] = [];
    for (const part of parts) tops.push(await top(part));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  };

  await page.goto(`/inspections/days/${today}`);
  const first = page.getByRole("button", { name: /^Came: Queue/ }).first();
  await expect(first).toBeEnabled();
  const box = (await first.boundingBox())!;
  const bar = (await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).boundingBox())!;
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  const counts = page.getByText("0 came · 0 didn't come · 8 not marked");
  const arrival = page.getByRole("button", { name: "Someone else came" });
  const figures = page.getByRole("region", { name: "This day in numbers" });
  await inOrder(counts, arrival, page.getByRole("searchbox", { name: "Find a buyer" }), list, page.getByRole("link", { name: "Add buyers" }), details, figures);

  // One waiting: said first, above everything else.
  await page.route("**/marks", (route) => route.abort());
  await first.click();
  await inOrder(page.getByText(/^1 mark is waiting to be saved\./), counts, arrival, list);
  await page.unroute("**/marks");
  await page.reload();
  await expect(page.getByText("1 came · 0 didn't come · 7 not marked")).toBeVisible();

  await page.getByRole("button", { name: "Close the day" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Mark these 7/ }).click();
  await expect(page.getByRole("button", { name: "Open it again" })).toBeVisible();
  await inOrder(details, figures, list);
  await expect(page.getByText(/came · .+ not marked/)).toHaveCount(0);
  await page.goto(`/inspections/days/${later}`);
  await inOrder(details, page.getByRole("link", { name: "Add buyers" }), page.getByText("Nobody is on the list yet."));
  await expect(arrival).toHaveCount(0);
});
