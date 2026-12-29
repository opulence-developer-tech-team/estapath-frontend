import crypto from "crypto";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { Browser, expect, Page, test } from "@playwright/test";
import sharp from "sharp";
import { apiAs, auditScreen, browserApiCalls, isPhone, navTo, newPerson, Person, resetResults, Scenario } from "./support";
import { addBuyer, assignTo, button, confirmHere, field, Figures, heading1, ID, joinAsRep, link, NAIRA, naira, nextPhone, noSideways, OTHER, OWNER, QaRep, readFigures, recordPayment, recordSale, region, saleFigure, seeText, signInAs } from "./office";
import { pdfPages } from "./pdf";
import { lagosDay, letters, readApi, shown } from "./today";
import { WALKTHROUGH } from "./walkthrough.config";

// Phase 8 walkthrough, Part 8.1 (doc 18): a buyer's personal details are
// removed and every figure stays; a receipt is found by its number; a group
// day is marked; files go through the store in use; the two chat screens
// come with their page. Runs after phase-7b.spec.ts on the same stack;
// numbering carries on from it.
//
// Every buyer, sale, payment and day is a QA record of this run. Seeded
// money is read as part of the totals, never changed, and no seeded buyer's
// details are ever removed.
test.describe.configure({ mode: "serial" });

const PHASE = 8;
const NUMBER = /\d{3}-\d{3}-\d{3}/;
const REMOVED = "Removed buyer";
// Prices and payments with kobo in them, so a rounding would show.
const PRICE = 9_876_543.21;
const PAID = [5_000_000.5, 4_876_542.71];

interface QaBuyer {
  name: string;
  path: string;
  phone: string;
  salePath?: string;
  payments: string[];
  receipt?: string;
}
const state: { estate: string; units: string[]; rep?: QaRep; enquirer?: QaBuyer; payer?: QaBuyer; owes?: QaBuyer; day?: string } = { estate: "", units: [] };
const need = <T,>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`Not run: it needs ${what}, and that step failed.`);
  return value;
};
const idIn = (path: string) => path.split("/").pop()!;
const made = async (person: Person, path: string, data: unknown) => {
  const res = await apiAs(person).write("post", path, data);
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};
const dialog = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name }).filter(shown);
// A photo nobody uploaded before.
const photo = async (name: string) => ({ name, mimeType: "image/jpeg", buffer: await sharp(crypto.randomBytes(120 * 160 * 3), { raw: { width: 120, height: 160, channels: 3 } }).jpeg().toBuffer() });

// Every amount of money in an answer, by its place: "sale.priceMinor" → kobo.
const amounts = (value: unknown, at = ""): Record<string, number> => {
  if (typeof value === "number") return /Minor$/.test(at) ? { [at]: value } : {};
  if (!value || typeof value !== "object") return {};
  return Object.assign({}, ...Object.entries(value).map(([key, inner]) => amounts(inner, at ? `${at}.${key}` : key)));
};
const moneyOf = async (owner: Person, buyer: QaBuyer) =>
  Object.assign(
    {},
    ...(await Promise.all([buyer.salePath!, `${buyer.salePath}/payments`, ...buyer.payments, "/dashboard"].map(async (path) => amounts(await readApi(owner.context.request, path), path))))
  ) as Record<string, number>;

// A buyer added on screen, with their own number.
const qaBuyer = async (page: Page, word: string): Promise<QaBuyer> => {
  const name = `QA ${word} ${letters()}`;
  const path = await addBuyer(page, name);
  const { buyer } = await readApi(page.context().request, path);
  return { name, path, phone: buyer.phoneE164, payments: [] };
};
const sell = async (page: Page, buyer: QaBuyer) => {
  await page.goto(buyer.path);
  buyer.salePath = await recordSale(page, state.estate, state.units.shift()!, PRICE, lagosDay());
};
const pay = async (page: Page, buyer: QaBuyer, amount: number, receipt?: Awaited<ReturnType<typeof photo>>) => {
  const path = await recordPayment(page, buyer.salePath!, amount, undefined, { receipt, sender: `Sender ${buyer.name.split(" ").pop()}` });
  await confirmHere(page);
  buyer.payments.push(path);
};
const openRemoval = async (page: Page, buyer: QaBuyer) => {
  await page.goto(buyer.path);
  await link(page, "Remove their personal details").click();
  await expect(heading1(page, `Remove ${buyer.name}'s personal details?`)).toBeVisible();
};
const removeForGood = async (page: Page, buyer: QaBuyer) => {
  await field(page, `Type ${buyer.name} to confirm`).fill(buyer.name);
  await button(page, "Remove their details for good").click();
  await seeText(page, "Their personal details were removed.");
};
// Not one of their words is on the page.
const nothingOf = async (page: Page, buyer: QaBuyer) => {
  const words = await page.locator("body").innerText();
  for (const secret of [buyer.name, buyer.name.split(" ").pop()!, buyer.phone, buyer.phone.slice(4)]) expect(words).not.toContain(secret);
};
// The search: a panel on a desktop, a sheet of its own on a phone.
const search = async (page: Page, words: string) => {
  const own = page.getByRole("button", { name: "Search buyers, sales and payments" }).filter(shown);
  if (await own.count()) await own.click();
  const box = page.getByRole("searchbox").filter(shown).first();
  await box.fill("");
  const answered = page.waitForResponse((res) => new URL(res.url()).pathname.endsWith("/search"));
  await box.fill(words);
  expect((await answered).status()).toBe(200);
};
const closeSearch = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(dialog(page, "Search")).toHaveCount(0);
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 106. Removing two buyers, and one who can't be ──────────────────────────

test("106. Two buyers' personal details are removed; every figure and balance stays", async ({ browser }: { browser: Browser }, testInfo) => {
  test.setTimeout(60 * 60_000);
  const s = new Scenario(testInfo, "106", "The Owner removes the details of a buyer who only enquired and of one who paid in full, and tries one who still owes; every figure and balance is the same to the kobo (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const rep = await newPerson(browser, testInfo);
  const { page } = owner;
  let figures: Figures = {};
  let money: Record<string, number> = {};

  await s.step("Sign in; a QA estate with plots at ₦9,876,543.21, and a new rep", "Ready", async () => {
    await signInAs(owner, OWNER);
    state.estate = `QA Leaving ${testInfo.project.name} ${ID}`;
    const { estate } = await made(owner, "/estates", { name: state.estate, location: { region: "Lagos", city: "Epe" }, description: "Walkthrough removals." });
    for (const label of ["G-1", "G-2", "G-3"]) {
      await made(owner, "/units", { estateId: estate.id, label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: Math.round(PRICE * NAIRA) });
      state.units.push(label);
    }
    await made(owner, "/payment-plans", { estateId: estate.id, name: "QA 4 months", depositType: "fixed", depositMinor: 2_000_000 * NAIRA, instalmentCount: 4, instalmentAmountRule: "equal_split", frequency: "monthly" });
    state.rep = await joinAsRep(owner, rep, "Ngozi", testInfo);
  }, { critical: true });
  await s.step("Add a buyer who only enquires, with a note and a follow-up that is late", "On their timeline", async () => {
    const buyer = await qaBuyer(page, "Enquirer");
    await made(owner, `${buyer.path}/notes`, { body: `${buyer.name} asked about plots near the lagoon.` });
    await assignTo(page, state.rep!);
    await page.reload();
    await seeText(page, `${buyer.name} asked about plots near the lagoon.`);
    state.enquirer = buyer;
  }, { critical: true });
  await s.step("Add a buyer who buys a plot and pays all of it in two payments, the first with a photo of the slip", "Balance ₦0, and a receipt made for them", async () => {
    const buyer = await qaBuyer(page, "Payer");
    await sell(page, buyer);
    await pay(page, buyer, PAID[0], await photo(`slip-${buyer.name.split(" ").pop()!.toLowerCase()}.jpg`));
    await pay(page, buyer, PAID[1]);
    expect(await saleFigure(page, buyer.salePath!, "Balance")).toBe(0);
    await page.goto(`${buyer.payments[0]}/receipt`);
    await button(page, "Make the receipt").click();
    const paper = region(page, /^Receipt number/);
    await expect(paper).toContainText(`For ${buyer.name}`);
    buyer.receipt = (await paper.innerText()).match(NUMBER)![0];
    state.payer = buyer;
    return `Receipt ${buyer.receipt}.`;
  }, { critical: true });
  await s.step("Add a buyer who buys and pays only the first part", "They still owe", async () => {
    const buyer = await qaBuyer(page, "Owes");
    await sell(page, buyer);
    await pay(page, buyer, PAID[0]);
    state.owes = buyer;
  });
  await s.step("Note every figure on Performance, and every amount on the sale, its payments and the dashboard", "Read, to the kobo", async () => {
    figures = await readFigures(page);
    money = await moneyOf(owner, state.payer!);
    expect(Object.keys(money).length).toBeGreaterThan(10);
    return `${Object.keys(figures).length} figures and ${Object.keys(money).length} amounts.`;
  }, { critical: true });

  await s.step("Try to remove the buyer who still owes", "Refused, with the amount, the way to settle it, and what to do if they only want no more calls", async () => {
    const buyer = need(state.owes, "the buyer who owes");
    await openRemoval(page, buyer);
    const why = region(page, "This can't be done yet");
    await expect(why).toContainText(/They still owe ₦4,876,542\.71 on G-2\./);
    await expect(why).toContainText("Asked not to be contacted");
    await expect(button(page, "Remove their details for good")).toHaveCount(0);
    const { version } = await readApi(owner.context.request, `${buyer.path}/removal`);
    expect((await apiAs(owner).write("post", `${buyer.path}/removal`, { name: buyer.name, version })).status(), "the API refuses too").toBe(409);
  });
  await s.shot(page, "still-owes");

  await s.step("Open the enquirer's removal: read what goes, type the wrong name, then the right one", "Nothing is kept of somebody who never paid; the wrong name is refused", async () => {
    const buyer = state.enquirer!;
    await openRemoval(page, buyer);
    await seeText(page, "for good. We can't bring them back.");
    await seeText(page, "If you import an old spreadsheet or chat again, their details come back.");
    await expect(page.getByText(/locked until/)).toHaveCount(0);
    await field(page, `Type ${buyer.name} to confirm`).fill("QA Somebody Else");
    await button(page, "Remove their details for good").click();
    await seeText(page, "That isn't the name on this buyer.");
    await removeForGood(page, buyer);
  }, { critical: true });
  await s.step("Open the payer's removal and confirm", "The screen says what is kept locked and until when, and never that the law says so", async () => {
    const buyer = state.payer!;
    await openRemoval(page, buyer);
    await seeText(page, /^We keep the name, number and receipt photos locked until .+, because the law may ask you for them\. Then we erase them\.$/);
    await noSideways(page);
    await s.shot(page, "what-goes-and-what-stays");
    await removeForGood(page, buyer);
  }, { critical: true });

  await s.step("Read every figure and every amount again", "All the same to the kobo; only follow-ups that are late now may be fewer", async () => {
    const { overdue_follow_ups: lateBefore, ...before } = figures;
    const { overdue_follow_ups: lateAfter, ...after } = await readFigures(page);
    expect(after).toEqual(before);
    expect(lateAfter).toBeLessThanOrEqual(lateBefore);
    expect(await moneyOf(owner, state.payer!)).toEqual(money);
    return `The same: ${Object.keys(before).length} figures, ${Object.keys(money).length} amounts. Late follow-ups ${lateBefore}, then ${lateAfter}.`;
  });
  await s.step("Wait for the worker to finish both", "Settings, Removed buyers says Finished for each", async () => {
    const ids = [state.enquirer!, state.payer!].map(({ path }) => idIn(path));
    for (const id of ids) {
      await page.goto(`/settings/removed-buyers?buyer=${id}`);
      const row = page.getByRole("list", { name: "Details removed" }).filter(shown).getByRole("listitem").first();
      // A last look comes five minutes after the removal.
      await expect(async () => {
        await page.reload();
        await expect(row.getByText(/^Finished ·/)).toBeVisible({ timeout: 20_000 });
      }).toPass({ timeout: 10 * 60_000, intervals: [15_000] });
    }
  });
  await s.step("Read the figures and amounts once more, with the worker done", "Still the same", async () => {
    const { overdue_follow_ups: lateNow, ...now } = await readFigures(page);
    const { overdue_follow_ups: lateBefore, ...before } = figures;
    expect(now).toEqual(before);
    expect(lateNow).toBeLessThanOrEqual(lateBefore);
    expect(await moneyOf(owner, state.payer!)).toEqual(money);
  });
  await rep.context.close();
  await owner.context.close();
});

// ── 107. Every place they were ──────────────────────────────────────────────

test("107. Every place the two buyers were, opened again", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "107", "The Owner looks for both buyers on every screen, in the search, the downloads, the receipt and the activity log; opens the locked record; and corrects a payment that a bank took back (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const both = () => [need(state.enquirer, "the enquirer of scenario 106"), need(state.payer, "the payer of scenario 106")];

  await s.step("Type each one's address, in their pages' every form", "“Buyer not found.” for each; their statement with no name on it", async () => {
    await signInAs(owner, OWNER);
    for (const buyer of both()) {
      for (const path of [buyer.path, `${buyer.path}/messages`]) {
        await page.goto(path);
        await seeText(page, /not found/i);
        await nothingOf(page, buyer);
      }
      // What they paid can still be read (18 §E4a), with no name on it.
      await page.goto(`${buyer.path}/statement`);
      await seeText(page, buyer.salePath ? "For Name removed at the buyer's request" : "This buyer had bought and paid nothing by this day");
      await expect(button(page, "Share")).toHaveCount(0);
      await nothingOf(page, buyer);
      const statuses = await Promise.all(["", "/timeline", "/inspections", "/chat-imports", "/removal"].map(async (rest) => (await apiAs(owner).get(`${buyer.path}${rest}`)).status()));
      expect(statuses.every((status) => status === 404), statuses.join()).toBe(true);
    }
  }, { critical: true });
  await s.step("Look for them on every list: Home, Buyers, Today, Payments, Collections, Inspections, Campaigns, Imports, Performance", "Neither name nor number on any", async () => {
    const lists = ["/dashboard", "/buyers", "/today", "/payments", "/collections", "/inspections", "/campaigns", "/imports", "/performance?section=sales", "/performance/list?metric=purchases", "/settings/activity"];
    for (const path of lists) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).filter(shown).first()).toBeVisible();
      await expect(page.getByTestId("skeleton").filter(shown)).toHaveCount(0);
      for (const buyer of both()) await nothingOf(page, buyer);
    }
    return `${lists.length} screens.`;
  });
  await s.step("Search for each name and number", "Nothing found", async () => {
    for (const buyer of both()) {
      for (const words of [buyer.name.split(" ").pop()!, buyer.phone]) {
        await search(page, words);
        await expect(page.locator(`a[href="${buyer.path}"]`)).toHaveCount(0);
        await seeText(page, /Nothing found|No match|Nothing matches/i);
        if (isPhone(testInfo)) await closeSearch(page);
      }
    }
  });
  await s.step("Open the payer's sale and both payments", "The money is there as “Removed buyer”, with no way to their page and nobody to call", async () => {
    const buyer = state.payer!;
    for (const path of [buyer.salePath!, ...buyer.payments]) {
      await page.goto(path);
      await expect(page.locator("main").filter(shown).getByText(REMOVED).filter(shown).first()).toBeVisible();
      await expect(page.locator(`a[href="${buyer.path}"], a[href^="tel:"], a[href^="https://wa.me"]`).filter(shown)).toHaveCount(0);
      await nothingOf(page, buyer);
    }
    expect(await saleFigure(page, buyer.salePath!, "Balance")).toBe(0);
  });
  await s.shot(page, "sale-of-a-removed-buyer");
  await s.step("Open the receipt made for them, and its file", "The number and the amount; “Name removed at the buyer's request” for the name", async () => {
    const buyer = state.payer!;
    const { receipts } = await readApi(owner.context.request, `${buyer.payments[0]}/issued-receipts`);
    const file = await apiAs(owner).get(`/issued-receipts/${receipts[0].id}/file`);
    expect(file.status()).toBe(200);
    const saved = testInfo.outputPath("receipt.pdf");
    await (await import("node:fs/promises")).writeFile(saved, await file.body());
    const words = pdfPages(saved).join(" ");
    expect(words).toContain(buyer.receipt!);
    expect(words).toContain(naira(PAID[0]));
    expect(words).toContain("Name removed at the buyer's request");
    expect(words).not.toContain(buyer.name.split(" ").pop()!);
    await page.goto(`${buyer.payments[0]}/receipt`);
    await expect(page.locator("main").filter(shown)).toContainText(buyer.receipt!);
    await nothingOf(page, buyer);
  });
  await s.step("Download the buyers, the sales and the payments", "Neither buyer in the first; the sale and the payments as “Removed buyer”", async () => {
    await page.goto("/buyers");
    const saving = page.waitForEvent("download", { timeout: 120_000 });
    await button(page, "Export CSV").click();
    const buyers = await readFile((await (await saving).path())!, "utf8");
    const others: Record<string, string> = {};
    for (const what of ["sales", "payments"]) {
      const res = await apiAs(owner).get(`/exports/${what}`);
      expect(res.status()).toBe(200);
      others[what] = await res.text();
    }
    for (const buyer of both()) for (const text of [buyers, ...Object.values(others)]) for (const secret of [buyer.name.split(" ").pop()!, buyer.phone.slice(4)]) expect(text).not.toContain(secret);
    expect(buyers).not.toContain(REMOVED);
    expect(others.sales.split("\n").filter((line) => line.includes(REMOVED) && line.includes("G-1") && line.includes(state.estate))).toHaveLength(1);
    expect(others.payments).toContain(REMOVED);
  });
  await s.step("Read the activity log", "Who removed the details and when, never whose; and payments with their amounts", async () => {
    await navTo(page, "Activity log");
    const log = page.getByRole("list", { name: "Activity log" }).filter(shown);
    await expect(log.getByText("Removed a buyer's personal details for good")).toHaveCount(2);
    await expect(log.getByText(`Confirmed a payment of ${naira(PAID[1])}`).first()).toBeVisible();
    for (const buyer of both()) await nothingOf(page, buyer);
  });
  await s.shot(page, "activity-log");

  await s.step("The bank takes back ₦1,000,000.10 of the first payment", "The sale owes it again, under “Removed buyer”; nobody to message or call, and the way to the locked record", async () => {
    const buyer = state.payer!;
    await page.goto(buyer.payments[0]);
    await link(page, "Reverse: the money never came").click();
    const reverse = page.getByRole("form", { name: "Reverse the payment" }).filter(shown);
    await field(reverse, "Amount to reverse (NGN)").fill("1000000.10");
    await field(reverse, "Why is it being reversed?").fill("The bank took it back");
    await button(reverse, "Reverse the payment").click();
    await expect(page.locator("header").getByText("Partly reversed").filter(shown).first()).toBeVisible();
    expect(await saleFigure(page, buyer.salePath!, "Balance")).toBe(1_000_000.1);
    await seeText(page, "so there is nobody to message or call from here.");
    await expect(page.locator('a[href^="tel:"], a[href^="https://wa.me"]').filter(shown)).toHaveCount(0);
  });
  await s.step("Open the locked record: first without a reason, then with one", "Refused without; then the name, the number, the sender and the photo", async () => {
    const buyer = state.payer!;
    await page.goto(buyer.salePath!);
    await link(page, "See the removed buyer's record").click();
    await expect(heading1(page, "Removed buyers")).toBeVisible();
    const row = page.getByRole("list", { name: "Details removed" }).filter(shown).getByRole("listitem");
    await expect(row).toHaveCount(1);
    await nothingOf(page, buyer);
    await row.getByRole("button", { name: /^Open the locked record/ }).click();
    const record = dialog(page, "Locked record");
    await button(record, "Open it").click();
    await expect(record.getByRole("alert")).toContainText("Say why in a few words.");
    await field(record, "Why do you need to open it?").fill("The bank took back a payment");
    await button(record, "Open it").click();
    await expect(record).toContainText(buyer.name);
    await expect(record).toContainText(`Sender ${buyer.name.split(" ").pop()}`);
    await expect(record.getByRole("img", { name: "Photo of a receipt" })).toBeVisible({ timeout: 60_000 });
    await button(record, "Close").click();
    await nothingOf(page, buyer);
    await page.goto("/settings/activity");
    await seeText(page, /Opened the locked record of a removed buyer.*The bank took back a payment/);
  });
  await s.step("The enquirer's row", "No locked record: nothing of theirs is left to open", async () => {
    await page.goto(`/settings/removed-buyers?buyer=${idIn(state.enquirer!.path)}`);
    const row = page.getByRole("list", { name: "Details removed" }).filter(shown).getByRole("listitem");
    await expect(row).toContainText("No locked record");
    await expect(row.getByRole("button")).toHaveCount(0);
  });
  await s.step("Add a new buyer with the enquirer's old number", "Allowed: the number is free, and nothing joins the two", async () => {
    const { buyer } = await made(owner, "/buyers", { name: `QA Later ${letters()}`, phone: state.enquirer!.phone, source: "referral" });
    await page.goto(`/buyers/${buyer.id}`);
    await expect(heading1(page, buyer.name)).toBeVisible();
    await expect(page.getByText("lagoon")).toHaveCount(0);
  });
  await owner.context.close();
});

// ── 108. Who may not ────────────────────────────────────────────────────────

test("108. A rep and another company can't remove a buyer or see who was removed", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "108", "The rep whose buyer it was, and the Owner of Second Homes Ltd, try the removal, the list and the locked record (sales rep; another company)", PHASE);
  const [owner, rep, other] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  let mine = { id: "", name: "" };
  let removalId = "";
  await s.step("The rep adds a buyer of their own and opens the page", "No way to remove the details", async () => {
    await signInAs(owner, OWNER);
    await signInAs(rep, need(state.rep, "the rep of scenario 106"));
    mine = (await made(rep, "/buyers", { name: `QA Mine ${letters()}`, phone: nextPhone(), source: "referral" })).buyer;
    const { removals } = await readApi(owner.context.request, `/buyer-removals?buyerId=${idIn(need(state.payer, "the payer of scenario 106").path)}`);
    removalId = removals[0].id;
    await rep.page.goto(`/buyers/${mine.id}`);
    await expect(heading1(rep.page, mine.name)).toBeVisible();
    await expect(link(rep.page, "Remove their personal details")).toHaveCount(0);
  }, { critical: true });
  await s.step("The rep types the addresses, and asks the API", "“You do not have access to this.”, and 403 for each", async () => {
    for (const path of [`/buyers/${mine.id}/remove-details`, "/settings/removed-buyers"]) {
      await rep.page.goto(path);
      await seeText(rep.page, "You do not have access to this.");
    }
    const api = apiAs(rep);
    const statuses = [
      await api.get(`/buyers/${mine.id}/removal`), await api.write("post", `/buyers/${mine.id}/removal`, { name: mine.name, version: new Date().toISOString() }),
      await api.get("/buyer-removals"), await api.get("/buyer-removals/hidden"), await api.write("post", `/buyer-removals/${removalId}/open`, { reason: "I would like to see" }),
    ].map((res) => res.status());
    expect(statuses).toEqual([403, 403, 403, 403, 403]);
  });
  await s.step("The rep looks for the buyer who was theirs", "Gone from their list, their search and Today", async () => {
    const buyer = state.enquirer!;
    for (const path of ["/buyers", "/today"]) {
      await rep.page.goto(path);
      await expect(rep.page.getByRole("heading", { level: 1 }).filter(shown).first()).toBeVisible();
      await nothingOf(rep.page, buyer);
    }
    expect((await apiAs(rep).get(buyer.path)).status()).toBe(404);
  });
  await s.step("The Owner of Second Homes Ltd asks for our buyer's removal and our locked record", "Not found, and their own list doesn't show ours", async () => {
    await signInAs(other, OTHER);
    const api = apiAs(other);
    const statuses = [await api.get(`/buyers/${mine.id}/removal`), await api.write("post", `/buyers/${mine.id}/removal`, { name: mine.name, version: new Date().toISOString() }), await api.write("post", `/buyer-removals/${removalId}/open`, { reason: "I would like to see" })].map((res) => res.status());
    expect(statuses).toEqual([404, 404, 404]);
    const { removals } = await readApi(other.context.request, "/buyer-removals");
    expect(removals.map((row: { id: string }) => row.id)).not.toContain(removalId);
    await other.page.goto(`/buyers/${mine.id}/remove-details`);
    await seeText(other.page, "Buyer not found.");
    await expect(other.page.getByText(mine.name)).toHaveCount(0);
  });
  await s.step("The rep's buyer is still there", "Nothing was removed", async () => {
    expect((await readApi(rep.context.request, `/buyers/${mine.id}`)).buyer.name).toBe(mine.name);
  });
  for (const person of [owner, rep, other]) await person.context.close();
});

// ── 109. A receipt by its number; a group day; files; the chat screens ─────

test("109. A receipt found by its number, a group day marked, and files from the store in use", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "109", "The Owner finds a receipt by its number, marks a group day, puts a logo on receipts, and opens a slip's photo; then reads a chat's messages (Owner/Admin, sales rep)", PHASE);
  const [owner, rep] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  const { page } = owner;
  let number = "";
  let slipFile = "";
  await s.step("Make a receipt for the buyer who still owes, and search for its number", "One receipt, and it opens", async () => {
    await signInAs(owner, OWNER);
    const buyer = need(state.owes, "the buyer who owes, of scenario 106");
    const { receipt } = await made(owner, `${buyer.payments[0]}/issued-receipts`, {});
    number = receipt.number;
    await page.goto("/dashboard");
    await search(page, number);
    const found = page.getByRole("link").filter({ hasText: number }).filter(shown);
    await expect(found).toHaveCount(1);
    await found.click();
    await expect(page).toHaveURL(new RegExp(`${buyer.payments[0]}/receipt`));
    await expect(region(page, /^Receipt number/)).toContainText(number);
    return `Found ${number}.`;
  });
  await s.step("Type it without the dashes, and a rep and another company type it", "Found by the Owner; nothing for a rep whose buyer it isn't", async () => {
    const plain = number.replace(/-/g, "");
    expect((await readApi(owner.context.request, `/search?q=${plain}`)).receipts).toHaveLength(1);
    await signInAs(rep, need(state.rep, "the rep of scenario 106"));
    expect((await readApi(rep.context.request, `/search?q=${number}`)).receipts).toEqual([]);
    const other = await newPerson(browser, testInfo);
    await signInAs(other, OTHER);
    expect((await readApi(other.context.request, `/search?q=${number}`)).receipts).toEqual([]);
    await other.context.close();
  });
  const names: string[] = [];
  await s.step("A group day today at the QA estate with three buyers", "Each buyer's row has its two answers side by side, none hidden", async () => {
    const { estates } = await readApi(owner.context.request, "/estates");
    const estateId = estates.find((estate: { name: string }) => estate.name === state.estate).id;
    const { user } = await readApi(owner.context.request, "/auth/me");
    const { day } = await made(owner, "/inspection-days", { estateId, startsAt: new Date().toISOString(), meetingPoint: "QA estate gate", inChargeUserId: user.id });
    const buyers = [];
    for (const word of ["Wale Oluwaseun-Adebayo", "Zainab", "Yusuf"]) {
      const { buyer } = await made(owner, "/buyers", { name: `QA ${word} ${letters()}`, phone: nextPhone(), source: "referral" });
      buyers.push({ buyerId: buyer.id });
      names.push(buyer.name);
    }
    await made(owner, `/inspection-days/${day.id}/buyers`, { buyers });
    state.day = `/inspections/days/${day.id}`;
    await page.goto(state.day);
    await noSideways(page);
    for (const name of names) {
      const came = (await button(page, `Came: ${name}`).boundingBox())!;
      const didnt = (await button(page, `Didn't come: ${name}`).boundingBox())!;
      expect(came.height).toBeGreaterThanOrEqual(48);
      expect(Math.abs(came.y - didnt.y), "side by side").toBeLessThanOrEqual(1);
    }
  });
  await s.step("Mark one Came and one Didn't come", "Saved, and still there after opening the page again", async () => {
    await button(page, `Came: ${names[0]}`).click();
    await seeText(page, `${names[0]}: saved.`);
    await button(page, `Didn't come: ${names[1]}`).click();
    await seeText(page, `${names[1]}: saved.`);
    await page.reload();
    const row = (name: string) => page.getByRole("listitem").filter({ hasText: name }).filter(shown);
    await expect(row(names[0]).first()).toContainText("Came");
    await expect(row(names[1]).first()).toContainText("Didn't come");
  });
  await s.shot(page, "group-day");
  await s.step("Put a logo on receipts, and record a payment with a photo", "The logo shows in Settings and is in the receipt's file; the photo opens on the payment, the very same bytes", async () => {
    const logo = await sharp({ create: { width: 200, height: 80, channels: 3, background: "#1a5c48" } }).png().toBuffer();
    await page.goto("/settings/organization");
    await field(page, "Logo").setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
    await seeText(page, "Logo saved.");
    const buyer = state.owes!;
    const slip = await photo("slip.jpg");
    const path = await recordPayment(page, buyer.salePath!, 100_000, undefined, { receipt: slip });
    await expect(page.getByRole("img", { name: /receipt/i }).filter(shown).first()).toBeVisible({ timeout: 60_000 });
    await confirmHere(page);
    const { payment } = await readApi(owner.context.request, path);
    slipFile = `/files/receipts/${payment.receipt.id}`;
    const bytes = await (await apiAs(owner).get(slipFile)).body();
    expect(Buffer.compare(bytes, slip.buffer)).toBe(0);
    const { receipt } = await made(owner, `${path}/issued-receipts`, {});
    const withLogo = (await (await apiAs(owner).get(`/issued-receipts/${receipt.id}/file`)).body()).toString("latin1");
    expect(withLogo).toMatch(/\/Subtype\s*\/Image/);
  });
  await s.step("Ask who may read the photo without signing in, and where the files are", "Nobody; in production mode none is on the server's own disk", async () => {
    const stranger = await newPerson(browser, testInfo);
    for (const path of [need(slipFile || undefined, "the photo of the step before"), "/organizations/current/logo"]) expect((await apiAs(stranger).get(path)).status()).toBe(401);
    await stranger.context.close();
    if (!WALKTHROUGH.production) return "Development mode keeps files in a folder, as before.";
    const onDisk = execFileSync("docker", ["compose", "exec", "-T", WALKTHROUGH.apiService, "find", "/app/.data", "-type", "f"], { cwd: WALKTHROUGH.backendPath, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    expect(onDisk).toBe("");
    return "No file on the server's disk: all are in the store.";
  });
  await s.step("Import a chat for the rep's buyer, and open its messages and its review", "Each comes with its page: the browser asks the API for neither", async () => {
    const { buyer } = await made(rep, "/buyers", { name: `QA Chat ${letters()}`, phone: nextPhone(), source: "whatsapp" });
    const text = [`12/11/2026, 09:14 - ${buyer.name}: Good morning, is plot 4 still available?`, "12/11/2026, 09:20 - QA Office: Yes. Would you like to see it on Saturday?", `12/11/2026, 09:31 - ${buyer.name}: Yes, Saturday at 10 is fine.`].join("\n");
    const { chatImport } = await made(rep, "/chat-imports/paste", { buyerId: buyer.id, text });
    await made(rep, `/chat-imports/${chatImport.id}/confirm`, { roles: chatImport.senders.map((sender: { index: number; label: string }) => ({ index: sender.index, role: sender.label === buyer.name ? "buyer" : "staff" })) });
    await expect.poll(async () => (await readApi(rep.context.request, `/chat-imports/${chatImport.id}`)).chatImport.status, { timeout: 120_000 }).toBe("ready_for_review");
    const asked = browserApiCalls(rep.page);
    await rep.page.goto(`/buyers/${buyer.id}/messages`);
    await seeText(rep.page, "Good morning, is plot 4 still available?");
    await rep.page.goto(`/buyers/${buyer.id}/chat-import/${chatImport.id}`);
    await expect(rep.page.getByRole("heading", { level: 1 }).filter(shown).first()).toBeVisible();
    await expect(rep.page.getByTestId("skeleton").filter(shown)).toHaveCount(0);
    expect(asked.filter((call) => /messages|chat-imports/.test(call))).toEqual([]);
  });
  for (const person of [owner, rep]) await person.context.close();
});

// ── 110. By keyboard ────────────────────────────────────────────────────────

test("110. The new pages can be used by keyboard", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "110", "Labels, names and focus on the removal page, Removed buyers and the locked record (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await signInAs(owner, OWNER);
  const buyer = (await made(owner, "/buyers", { name: `QA Keys ${letters()}`, phone: nextPhone(), source: "referral" })).buyer;
  const clean = { unlabeled: [], unnamedButtons: [], noFocusStyle: [] };
  await s.step("Tab through the removal page", "Every field has a label, every button a name, and focus shows", async () => {
    await page.goto(`/buyers/${buyer.id}/remove-details`);
    await expect(field(page, `Type ${buyer.name} to confirm`)).toBeEnabled();
    expect(await auditScreen(page)).toEqual(clean);
  });
  await s.step("Tab through Removed buyers, then through the locked record's question", "The same", async () => {
    await page.goto("/settings/removed-buyers");
    await expect(page.getByRole("list", { name: "Details removed" }).filter(shown)).toBeVisible();
    expect(await auditScreen(page)).toEqual(clean);
    await page.getByRole("button", { name: /^Open the locked record/ }).filter(shown).first().click();
    await expect(dialog(page, "Locked record")).toBeVisible();
    expect(await auditScreen(page)).toEqual(clean);
  });
  await s.step("Remove the details with the keyboard alone", "Done, and back on Buyers", async () => {
    await page.goto(`/buyers/${buyer.id}/remove-details`);
    await field(page, `Type ${buyer.name} to confirm`).focus();
    await page.keyboard.type(buyer.name);
    await page.keyboard.press("Enter");
    await seeText(page, "Their personal details were removed.");
    await expect(page).toHaveURL(/\/buyers$/);
  });
  await owner.context.close();
});
