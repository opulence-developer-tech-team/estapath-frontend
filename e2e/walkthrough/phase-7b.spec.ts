import crypto from "crypto";
import { Browser, expect, Page, test } from "@playwright/test";
import { shared, withoutLeaving, withShareSheet } from "../shareSheet";
import { apiAs, auditScreen, navTo, newPerson, Person, qaEmail, resetResults, Scenario, setOnline } from "./support";
import { addBuyer, amountIn, assignTo, button, confirmHere, expectMoved, field, Figures, form, headerText, heading1, ID, joinAsRep, link, NAIRA, naira, newCompany, nextPhone, noSideways, OTHER, OWNER, QaRep, readFigures, recordPayment, recordSale, region, said, saleFigure, seeText, signInAs } from "./office";
import { pdfPages } from "./pdf";
import { lagosDay, letters, readApi, shown } from "./today";

// Phase 7b walkthrough (doc 17): the receipt and the statement a buyer is
// given, group inspection days, and who sees what. Runs after phase-7.spec.ts
// on the same stack; numbering carries on from it.
//
// Chromium has no phone's share sheet, so a stand-in takes the file. That a
// receipt arrives in WhatsApp itself is NOT proved here. Every estate, buyer,
// sale, payment and day is a QA record of this run; seeded money is never
// changed.
test.describe.configure({ mode: "serial" });

const PHASE = "7b";
const NUMBER = /\d{3}-\d{3}-\d{3}/;
const state: { estate: string; estateId?: string; units: string[]; ada?: QaRep; bayo?: QaRep; buyerName: string; buyerPath: string; salePath: string; payment?: string; adas?: { buyerPath: string; payment: string; name: string }; day?: string } = { estate: "", units: [], buyerName: "", buyerPath: "", salePath: "" };
const need = <T,>(value: T | undefined | "", what: string): T => {
  if (!value) throw new Error(`Not run: it needs ${what}, and that step failed.`);
  return value;
};
const lagosNow = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Lagos", dateStyle: "short", timeStyle: "short" }).format(new Date()).replace(" ", "T");
const sheet = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name }).filter(shown);
const question = (page: Page, name: string) => sheet(page, `Did you send it to ${name}?`);
const paperOf = (page: Page, name: RegExp) => page.getByRole("region", { name }).filter(shown).first();
const idIn = (path: string) => path.split("/").pop()!;
const made = async (person: Person, path: string, data: unknown) => {
  const res = await apiAs(person).write("post", path, data);
  expect(res.ok(), `${path}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};
// The person's own buyers, set up through the API; the day itself is on screen.
const buyersOf = async (person: Person, words: string[], more: Record<string, unknown> = {}) => {
  const all: { id: string; name: string }[] = [];
  for (const word of words) {
    const name = `QA ${word} ${letters()}`;
    all.push({ id: (await made(person, "/buyers", { name, phone: nextPhone(), source: "referral", confirmSimilar: true, ...more })).buyer.id, name });
  }
  return all;
};

// ── What a person does at a group day ───────────────────────────────────────

const row = (page: Page, name: string) => page.getByRole("list", { name: /^(Your buyers|Buyers)$/ }).filter(shown).getByRole("listitem").filter({ hasText: name });
const planDay = async (page: Page, when: string, { seats, inCharge, place = "QA estate gate" }: { seats?: number; inCharge?: string; place?: string } = {}) => {
  await navTo(page, "Inspections");
  await link(page, "Group days").click();
  await link(page, "Plan a group day").click();
  await field(page, "Estate").selectOption({ label: state.estate });
  await field(page, "Date and start time").fill(when);
  await field(page, "Where to meet").fill(place);
  const people = field(page, "Person in charge");
  await expect(people.getByRole("option")).not.toHaveCount(1);
  if (inCharge) await expect(people.getByRole("option", { name: inCharge })).toHaveCount(1);
  await people.selectOption(inCharge ? { label: inCharge } : { index: 1 });
  if (seats) await field(page, "Seats (optional)").fill(String(seats));
  await button(page, "Save group day").click();
  await expect(heading1(page, `Group day at ${state.estate}`)).toBeVisible();
  return new URL(page.url()).pathname;
};
const addToDay = async (page: Page, day: string, names: string[]) => {
  await page.goto(`${day}/add`);
  for (const name of names) {
    await field(page, "Find a buyer").fill(name);
    await page.getByRole("checkbox", { name: new RegExp(name) }).filter(shown).check();
  }
  await button(page, `Add ${names.length === 1 ? "1 buyer" : `${names.length} buyers`}`).click();
};
const added = (page: Page, count: number, all: number) => seeText(page, `${count} of ${all} added.`);
const openDay = async (page: Page, day: string) => {
  await page.goto(day);
  await expect(heading1(page, `Group day at ${state.estate}`)).toBeVisible();
};
const marks = async (page: Page, what: "Came" | "Didn't come", name: string) => {
  await button(page, `${what}: ${name}`).click();
  await seeText(page, `${name}: saved.`);
  await expect(row(page, name)).toContainText(what);
};
const dayFigures = async (page: Page) => {
  const figures = region(page, /in numbers$/);
  await expect(figures).toBeVisible();
  const pairs = await figures.locator("dl > div").evaluateAll((boxes) => boxes.map((box) => [box.querySelector("dt")!.textContent, Number(box.querySelector("dd")!.textContent)]));
  return Object.fromEntries(pairs) as Record<string, number>;
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 98. The receipt for the buyer ───────────────────────────────────────────

test("98. A receipt from a confirmed payment, given to the buyer, then no longer true", async ({ browser }: { browser: Browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "98", "The Owner records a payment, confirms it, makes the buyer's receipt, reads the file, shares it (a stand-in for the share sheet), and part of the money is recalled (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await withShareSheet(page);
  let number = "";
  let figures = { paid: 0, balance: 0 };
  let stage = "";
  const readStage = async () => (await readApi(owner.context.request, state.buyerPath)).buyer.stage as string;
  const receipt = () => paperOf(page, /^Receipt number/);
  const readSale = async () => ({ paid: await saleFigure(page, state.salePath, "Paid"), balance: await saleFigure(page, state.salePath, "Balance") });
  await s.step("Sign in; a QA estate, a buyer, and a ₦10,000,000 sale dated 40 days ago", "The sale's page", async () => {
    await signInAs(owner, OWNER);
    state.estate = `QA Papers ${testInfo.project.name} ${ID}`;
    state.estateId = (await made(owner, "/estates", { name: state.estate, location: { region: "Lagos", city: "Epe" }, description: "Walkthrough receipts and group days." })).estate.id;
    for (const label of ["R-1", "R-2", "R-3", "R-4"]) {
      await made(owner, "/units", { estateId: state.estateId, label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 10_000_000 * NAIRA });
      state.units.push(label);
    }
    await made(owner, "/payment-plans", { estateId: state.estateId, name: "QA 4 months", depositType: "fixed", depositMinor: 2_000_000 * NAIRA, instalmentCount: 4, instalmentAmountRule: "equal_split", frequency: "monthly" });
    state.buyerName = `QA Papers ${letters()}`;
    state.buyerPath = await addBuyer(page, state.buyerName);
    state.salePath = await recordSale(page, state.estate, state.units.shift()!, 10_000_000, lagosDay(-40));
  }, { critical: true });
  await s.step("Record a ₦2,000,000 payment made 35 days ago", "While it is being checked there is no way to a receipt, and its address says why", async () => {
    state.payment = await recordPayment(page, state.salePath, 2_000_000, lagosDay(-35));
    await expect(link(page, "Receipt for the buyer")).toHaveCount(0);
    await page.goto(`${state.payment}/receipt`);
    await seeText(page, "This payment is still being checked, so there is no receipt yet.");
    await expect(button(page, "Make the receipt")).toHaveCount(0);
    expect((await apiAs(owner).write("post", `${state.payment}/issued-receipts`, {})).status(), "the API refuses too").toBe(409);
  }, { critical: true });
  await s.step("Confirm it, open Receipt for the buyer, make the receipt", "₦2,000,000 in figures and words, and what is left to pay as the sale page says", async () => {
    await page.goto(state.payment!);
    await confirmHere(page);
    figures = await readSale();
    stage = await readStage();
    await page.goto(state.payment!);
    await link(page, "Receipt for the buyer").click();
    await button(page, "Make the receipt").click();
    for (const words of [`For ${state.buyerName}`, naira(2_000_000), "Two million naira", naira(figures.balance), "Bank transfer", state.estate]) await expect(receipt()).toContainText(words);
    number = (await receipt().innerText()).match(NUMBER)![0];
    expect(figures).toEqual({ paid: 2_000_000, balance: 8_000_000 });
    return `Receipt ${number}; the sale page: paid ${naira(figures.paid)}, balance ${naira(figures.balance)}.`;
  }, { critical: true });
  await s.shot(page, "receipt");
  await s.step("Download the file, open it and read it", "One page; the same number, buyer, amount and balance as on the screen", async () => {
    const saving = page.waitForEvent("download");
    await button(receipt(), `Download receipt ${number}`).click();
    const file = await saving;
    expect(file.suggestedFilename()).toBe(`Payment receipt ${number}.pdf`);
    const pages = pdfPages(await file.path());
    expect(pages).toHaveLength(1);
    for (const words of [number, state.buyerName, naira(2_000_000), "Two million naira", naira(figures.balance), "It is not a tax invoice or a proof of ownership."]) expect(pages[0]).toContain(words);
    return `Read in the file: ${number}, ${naira(2_000_000)}, left ${naira(figures.balance)}.`;
  });
  await s.step("Ask for the same payment's receipt again: come back to the page, and twice at once through the API", "The same receipt every time", async () => {
    await page.reload();
    await expect(receipt()).toContainText(number);
    await expect(page.getByRole("button", { name: /^Make/ }).filter(shown)).toHaveCount(0);
    const answers = await Promise.all([1, 2].map(() => made(owner, `${state.payment}/issued-receipts`, {})));
    expect(answers.map((answer) => answer.receipt.number)).toEqual([number, number]);
  });
  await s.step("Share it, then answer Not sent", "The stand-in got the PDF; nothing is on the timeline", async () => {
    await expect(receipt()).toContainText("Choose this chat.");
    await button(receipt(), "Share the receipt").click();
    await expect(question(page, state.buyerName)).toBeVisible();
    expect((await shared(page)).map(({ name, type }) => [name, type])).toEqual([[`Payment receipt ${number}.pdf`, "application/pdf"]]);
    await button(question(page, state.buyerName), "Not sent").click();
    await expect(question(page, state.buyerName)).toHaveCount(0);
    const { events } = await readApi(owner.context.request, `${state.buyerPath}/timeline`);
    expect(events.filter((event: { kind: string }) => event.kind === "conversation_message")).toEqual([]);
  });
  await s.step("Share it again, answer Yes, and read the buyer's timeline", "“Shared as a file”, with the receipt's number", async () => {
    await button(receipt(), "Share the receipt").click();
    await button(question(page, state.buyerName), "Yes, I sent it").click();
    await seeText(page, "Message logged.");
    await page.goto(state.buyerPath);
    await seeText(page, `Shared as a file · Receipt ${number}`);
  });
  await s.step("Read the sale and the buyer again", "Making, reading and sharing moved no money and no stage", async () => {
    expect(await readSale()).toEqual(figures);
    expect(await readStage()).toBe(stage);
    return `Paid ${naira(figures.paid)}, balance ${naira(figures.balance)}, stage ${stage}.`;
  });
  await s.step("Reverse ₦500,000 of the payment", "Straight away: the buyer holds a receipt that is no longer true", async () => {
    await page.goto(state.payment!);
    await link(page, "Reverse: the money never came").click();
    const reverse = form(page, "Reverse the payment");
    await field(reverse, "Amount to reverse (NGN)").fill("500000");
    await field(reverse, "Why is it being reversed?").fill("Part of the transfer was recalled by the bank");
    await button(reverse, "Reverse the payment").click();
    await expect(headerText(page, "Partly reversed")).toBeVisible();
    await expect(region(page, "Receipts no longer true")).toContainText(`${state.buyerName} holds receipt ${number}, which is no longer true.`);
  });
  await s.step("Open it, make the new receipt, and tell the buyer", "₦1,500,000, replacing the old number; the balance is the sale page's; the warning goes only once they are told", async () => {
    await region(page, "Receipts no longer true").getByRole("link", { name: /^Open the receipt/ }).click();
    const tell = region(page, "Tell the buyer");
    await button(page, "Make the new receipt").click();
    await expect(receipt()).toContainText(naira(1_500_000));
    await expect(receipt()).toContainText(`This replaces receipt ${number}.`);
    await expect(receipt()).toContainText(naira(8_500_000));
    const earlier = region(page, "Earlier receipts");
    await earlier.getByText(number).click();
    await expect(earlier).toContainText("No longer valid");
    await s.shot(page, "no-longer-true");
    await button(tell, "I've told them").click();
    await seeText(page, "Saved on the buyer's timeline.");
    await expect(region(page, "Tell the buyer")).toHaveCount(0);
    expect(await saleFigure(page, state.salePath, "Balance")).toBe(8_500_000);
  });
  await owner.context.close();
});

// ── 99. The statement ───────────────────────────────────────────────────────

test("99. A buyer's statement, today and on an earlier day", async ({ browser }, testInfo) => {
  test.setTimeout(30 * 60_000);
  const s = new Scenario(testInfo, "99", "The Owner makes the buyer's statement for today and for 30 days ago, beside the sale page, and gives it to them (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await withShareSheet(page);
  await withoutLeaving(page);
  const paper = () => paperOf(page, /^As at/);
  // A label and the money beside it, in the statement's totals.
  const total = async (label: string) => amountIn(await paper().getByText(label, { exact: true }).first().locator("..").innerText());
  await s.step("Record and confirm ₦1,250,000 paid today, and record ₦300,000 that nobody has checked", "The sale: paid ₦2,750,000, balance ₦7,250,000", async () => {
    await signInAs(owner, OWNER);
    await recordPayment(page, need(state.salePath, "the sale of scenario 98"), 1_250_000);
    await confirmHere(page);
    await recordPayment(page, state.salePath, 300_000);
    expect([await saleFigure(page, state.salePath, "Paid"), await saleFigure(page, state.salePath, "Balance")]).toEqual([2_750_000, 7_250_000]);
  }, { critical: true });
  await s.step("From the sale, open Statement for the buyer", "Today: paid in all and left to pay are the sale page's; the ₦300,000 is named and not counted", async () => {
    await link(page, "Statement for the buyer").click();
    await expect(paper()).toContainText(`For ${state.buyerName}`);
    expect([await total("Paid in all"), await total("Left to pay")]).toEqual([2_750_000, 7_250_000]);
    await expect(paper()).toContainText(`A payment of ${naira(300_000)} dated`);
    await expect(paper()).toContainText("It is not counted above.");
    await noSideways(page);
    return "Paid in all ₦2,750,000, left to pay ₦7,250,000.";
  });
  await s.shot(page, "statement");
  await s.step("Choose 30 days ago", "Paid in all ₦1,500,000 (the ₦2,000,000 of 35 days ago less what was recalled since), left ₦8,500,000; today's payments aren't there", async () => {
    await page.getByRole("textbox", { name: "As at" }).filter(shown).or(field(page, "As at")).first().fill(lagosDay(-30));
    await button(page, "Show").click();
    await expect(paper()).not.toContainText(naira(1_250_000));
    expect([await total("Paid in all"), await total("Left to pay")]).toEqual([1_500_000, 8_500_000]);
    await expect(paper()).not.toContainText(naira(300_000));
  });
  await s.step("Choose tomorrow, then a day before the sale", "Tomorrow is refused; before the sale there is no statement", async () => {
    expect((await apiAs(owner).get(`${state.buyerPath}/statement?asOf=${lagosDay(1)}`)).status()).toBe(400);
    await field(page, "As at").fill(lagosDay(-60));
    await button(page, "Show").click();
    await seeText(page, "This buyer had bought and paid nothing by this day, so there is no statement.");
    await field(page, "As at").fill(lagosDay());
    await button(page, "Show").click();
    await expect(paper()).toContainText(naira(7_250_000));
  });
  const give = () => region(page, "Give it to the buyer");
  await s.step("Make it, download it and read the file", "The same totals as on the screen, and every payment; the recalled part as a correction", async () => {
    await button(give(), "Make the statement to share").click();
    const saving = page.waitForEvent("download");
    await button(give(), "Download the statement").click();
    const file = await saving;
    expect(file.suggestedFilename()).toBe(`Statement ${lagosDay()}.pdf`);
    const words = pdfPages(await file.path()).join(" ");
    for (const amount of [2_750_000, 7_250_000, 1_250_000, 300_000]) expect(words).toContain(naira(amount));
    expect(words).toContain(`was corrected to ${naira(1_500_000)}`);
  });
  await s.step("Share it and answer Not sent, then Yes", "Only the Yes is on the timeline", async () => {
    await button(give(), "Share the statement").click();
    await button(question(page, state.buyerName), "Not sent").click();
    await expect(question(page, state.buyerName)).toHaveCount(0);
    await button(give(), "Share the statement").click();
    await button(question(page, state.buyerName), "Yes, I sent it").click();
    await seeText(page, "Message logged.");
    await page.goto(state.buyerPath);
    await seeText(page, /Shared as a file · Statement as at/);
    const { events } = await readApi(owner.context.request, `${state.buyerPath}/timeline`);
    expect(events.filter((event: { message?: { purpose: string } }) => event.message?.purpose === "buyer_statement")).toHaveLength(1);
  });
  await s.step("Send as text", "The words are read first; the link goes to the buyer's own number", async () => {
    await page.goto(`${state.buyerPath}/statement`);
    await button(give(), "Make the statement to share").click();
    await button(give(), "Send as text").click();
    await expect(give().getByLabel("The words that will be sent")).toContainText(`Paid in all: ${naira(2_750_000)}`);
    await give().getByRole("link", { name: "Send in WhatsApp" }).click();
    const [sent] = await page.evaluate(() => (window as unknown as { links: string[] }).links);
    expect(sent).toMatch(/^https:\/\/wa\.me\/234809\d{7}\?text=/);
    await button(question(page, state.buyerName), "Not sent").click();
    await expect(question(page, state.buyerName)).toHaveCount(0);
  });
  await owner.context.close();
});

// ── 100. Planning a group day ───────────────────────────────────────────────

test("100. A group day is planned, two reps add their buyers, and the seats run out", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "100", "The Owner plans a group day with 4 seats; Ada and Bayo add their own buyers; the last seat; asking a buyer, and Said yes; the day moves and is cancelled (Owner/Admin, two sales reps)", PHASE);
  const [owner, ada, bayo] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  const { page } = owner;
  for (const person of [page, ada.page]) await withoutLeaving(person);
  let adas: { id: string; name: string }[] = [];
  let bayos: { id: string; name: string }[] = [];
  let day = "";
  await s.step("The Owner invites two reps; both join and have buyers of their own", "Ada has three, Bayo two", async () => {
    await signInAs(owner, OWNER);
    state.ada = await joinAsRep(owner, ada, "Ada", testInfo);
    state.bayo = await joinAsRep(owner, bayo, "Bayo", testInfo);
    adas = await buyersOf(ada, ["Amina", "Bola", "Chidi"]);
    bayos = await buyersOf(bayo, ["Dayo", "Efe"]);
  }, { critical: true });
  await s.step("From Inspections, the Owner plans a day in three days at 11:00, 4 seats", "“0 of 4 seats taken”", async () => {
    day = await planDay(page, `${lagosDay(3)}T11:00`, { seats: 4 });
    await seeText(page, "0 of 4 seats taken");
  }, { critical: true });
  await s.step("Ada adds Amina with one more person, and Bola", "3 seats taken; she sees her own two", async () => {
    await ada.page.goto(`${day}/add`);
    for (const { name } of adas.slice(0, 2)) {
      await field(ada.page, "Find a buyer").fill(name);
      await ada.page.getByRole("checkbox", { name: new RegExp(name) }).filter(shown).check();
    }
    await region(ada.page, "Chosen: 2 buyers").getByRole("listitem").filter({ hasText: adas[0].name }).getByLabel("How many come with them?").selectOption("1");
    await button(ada.page, "Add 2 buyers").click();
    await added(ada.page, 2, 2);
    await openDay(ada.page, day);
    await seeText(ada.page, "3 of 4 seats taken");
    await expect(row(ada.page, adas[0].name)).toContainText("and 1 with them");
  });
  await s.step("Bayo adds both of his: one seat is left", "One added, the other “No seat left”, and he sees none of Ada's buyers", async () => {
    await addToDay(bayo.page, day, bayos.map(({ name }) => name));
    await added(bayo.page, 1, 2);
    await seeText(bayo.page, "No seat left");
    await openDay(bayo.page, day);
    await seeText(bayo.page, "4 of 4 seats taken");
    for (const { name } of adas) await expect(bayo.page.getByText(name)).toHaveCount(0);
  });
  await s.step("Ada asks Chidi with a message, and Chidi says yes when it is full", "Asking takes no seat; Said yes is refused with the reason until the Owner raises the seats", async () => {
    await openDay(ada.page, day);
    await link(ada.page, "Invite buyers").click();
    await field(ada.page, "Find a buyer").fill(adas[2].name);
    await button(ada.page, `Invite ${adas[2].name}`).click();
    const message = sheet(ada.page, `Message to ${adas[2].name}`);
    await expect(message.getByLabel("The words that will be sent")).toContainText("Would you like to come?");
    await message.getByRole("link", { name: "Send in WhatsApp" }).click();
    await button(question(ada.page, adas[2].name), "Yes, I sent it").click();
    await openDay(ada.page, day);
    await button(ada.page, `Said yes: ${adas[2].name}`).click();
    await seeText(ada.page, `There is no seat left for ${adas[2].name}.`);
    await openDay(page, day);
    await link(page, "Change the day").click();
    await field(page, "Seats (optional)").fill("6");
    await button(page, "Save changes").click();
    await seeText(page, "4 of 6 seats taken");
    await openDay(ada.page, day);
    await button(ada.page, `Said yes: ${adas[2].name}`).click();
    await seeText(ada.page, "5 of 6 seats taken");
  });
  await s.shot(ada.page, "rep-day");
  await s.step("The Owner moves the day by one day", "Everyone coming must be told again: those who agreed by phone too, with no message to them ever logged", async () => {
    await openDay(page, day);
    await expect(region(page, "To be told again")).toHaveCount(0);
    await link(page, "Change the day").click();
    await field(page, "Date and start time").fill(`${lagosDay(4)}T10:00`);
    await button(page, "Save changes").click();
    await expect(region(page, "To be told again").getByRole("listitem")).toHaveCount(4);
    await expect(region(page, "To be told again")).toContainText(adas[0].name);
    const { events } = await readApi(owner.context.request, `/buyers/${adas[0].id}/timeline`);
    expect(events.filter((event: { kind: string }) => event.kind === "conversation_message")).toEqual([]);
    const { inspections } = await readApi(owner.context.request, `/inspections?buyerId=${adas[0].id}`);
    expect(new Date(inspections[0].scheduledAt).toISOString()).toBe(new Date(`${lagosDay(4)}T10:00:00+01:00`).toISOString());
  });
  await s.shot(page, "to-be-told");
  await s.step("Ada tells Amina by message, and says she rang Bola", "Each leaves her list; both are on their timelines", async () => {
    await openDay(ada.page, day);
    const toTell = region(ada.page, "To be told again");
    await expect(toTell.getByRole("listitem")).toHaveCount(3);
    await button(ada.page, `Tell them: ${adas[0].name}`).click();
    await sheet(ada.page, `Message to ${adas[0].name}`).getByRole("link", { name: "Send in WhatsApp" }).click();
    await button(question(ada.page, adas[0].name), "Yes, I sent it").click();
    await expect(toTell.getByRole("listitem")).toHaveCount(2);
    await button(ada.page, `Tell them: ${adas[1].name}`).click();
    await button(sheet(ada.page, `Message to ${adas[1].name}`), "I've told them").click();
    await expect(toTell.getByRole("listitem")).toHaveCount(1);
    await ada.page.goto(`/buyers/${adas[1].id}`);
    await seeText(ada.page, "Told them that the group day changed or is cancelled");
  });
  await s.step("The Owner cancels the day: heavy rain", "Every visit is cancelled, and all four are to be told", async () => {
    await openDay(page, day);
    await button(page, "Cancel the day").click();
    const cancel = sheet(page, "Cancel this group day?");
    await field(cancel, "Why is it cancelled?").fill("Heavy rain");
    await button(cancel, "Cancel the day").click();
    await seeText(page, "Cancelled: Heavy rain");
    await expect(region(page, "To be told it is cancelled").getByRole("listitem")).toHaveCount(4);
    const { inspections } = await readApi(owner.context.request, `/inspections?buyerId=${bayos[0].id}`);
    expect(inspections.map((visit: { status: string }) => visit.status)).toEqual(["cancelled"]);
  });
  await s.shot(page, "cancelled");
  for (const person of [owner, ada, bayo]) await person.context.close();
});

// ── 101. At the gate ────────────────────────────────────────────────────────

test("101. At the gate: one tap each, no network, and somebody who wasn't on the list", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "101", "A group day today: marks with one tap, one undone, one with no network, an arrival and an arrival undone, one person for the gate list, and closing (Owner/Admin, two sales reps)", PHASE);
  const [owner, ada, bayo] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  const { page } = owner;
  let adas: { id: string; name: string }[] = [];
  let bayos: { id: string; name: string }[] = [];
  let day = "";
  await s.step("A day that is on now, with three of Ada's buyers and one of Bayo's", "Each rep sees their own", async () => {
    await signInAs(owner, OWNER);
    await signInAs(ada, need(state.ada, "the reps of scenario 100"));
    await signInAs(bayo, need(state.bayo, "the reps of scenario 100"));
    adas = await buyersOf(ada, ["Gbenga", "Halima", "Idris"]);
    bayos = await buyersOf(bayo, ["Jumoke"]);
    day = await planDay(page, lagosNow());
    state.day = day;
    await addToDay(ada.page, day, adas.map(({ name }) => name));
    await added(ada.page, 3, 3);
    await addToDay(bayo.page, day, bayos.map(({ name }) => name));
    await added(bayo.page, 1, 1);
  }, { critical: true });
  await s.step("Ada taps Came for Gbenga, Came for Halima, then Undo on Halima", "One tap each; Halima is not marked again", async () => {
    await openDay(ada.page, day);
    await marks(ada.page, "Came", adas[0].name);
    await marks(ada.page, "Came", adas[1].name);
    await button(ada.page, `Undo the mark on ${adas[1].name}`).click();
    await expect(button(ada.page, `Came: ${adas[1].name}`)).toBeVisible();
    await expect(row(ada.page, adas[1].name)).toContainText("Not marked");
  });
  await s.step("With no network, Ada taps Didn't come for Halima; the network comes back", "“Waiting to be saved”, then saved only after the server's answer", async () => {
    await setOnline(ada, false);
    await button(ada.page, `Didn't come: ${adas[1].name}`).click();
    await expect(row(ada.page, adas[1].name)).toContainText("Didn't come. Waiting to be saved");
    await s.shot(ada.page, "no-network");
    await setOnline(ada, true);
    await expect(row(ada.page, adas[1].name)).not.toContainText("Waiting to be saved", { timeout: 60_000 });
    const { buyers } = await readApi(ada.context.request, day.replace("/inspections/days", "/inspection-days"));
    expect(buyers.find((one: { buyer: { id: string } }) => one.buyer.id === adas[1].id).status).toBe("no_show");
  });
  const arrives = async (name: string, guests: string) => {
    await button(ada.page, "Someone else came").click();
    const arrival = sheet(ada.page, "Someone else came");
    await field(arrival, "Phone number").fill(nextPhone());
    await button(arrival, "Look them up").click();
    await field(arrival, "Full name").fill(name);
    await field(arrival, "How many come with them?").selectOption(guests);
    await button(arrival, "Add them as Came").click();
    await expect(row(ada.page, name)).toContainText("Came without a booking");
  };
  await s.step("Somebody arrives who was never booked, with 2 people", "Looked up by number, added as Ada's buyer, on the list as Came", async () => {
    await arrives(`QA Peju ${letters()}`, "2");
  });
  await s.step("Another arrival is added by mistake, and undone", "Off the day; they stay in Ada's list of buyers", async () => {
    const name = `QA Mistake ${letters()}`;
    await arrives(name, "0");
    await button(ada.page, `Undo the mark on ${name}`).click();
    await seeText(ada.page, `${name} is off the day. They stay in your list of buyers.`);
    await expect(row(ada.page, name)).toHaveCount(0);
    await ada.page.goto(`/buyers?search=${encodeURIComponent(name)}`);
    await seeText(ada.page, name);
  });
  await s.step("The Owner lets Bayo mark everyone on this day", "Bayo now sees Idris, with the last 3 digits only, and marks them", async () => {
    await openDay(bayo.page, day);
    await expect(row(bayo.page, adas[2].name)).toHaveCount(0);
    await openDay(page, day);
    await button(page, "Who can mark everyone").click();
    const gate = sheet(page, "Who can mark everyone");
    const name = `Bayo ${state.bayo!.lastName}`;
    await expect(gate.getByRole("option", { name })).toHaveCount(1);
    await field(gate, "Who can mark everyone").selectOption({ label: name });
    await button(gate, "Save").click();
    await seeText(page, `${name} can mark everyone`);
    await openDay(bayo.page, day);
    await expect(row(bayo.page, adas[2].name)).toContainText(/Phone ends in \d{3}/);
    await expect(row(bayo.page, adas[2].name)).not.toContainText(/0809|\+234/);
    await marks(bayo.page, "Came", adas[2].name);
    const res = await apiAs(bayo).get(`/buyers/${adas[2].id}`);
    expect(res.status(), "the buyer's page stays closed to him").toBe(404);
  });
  await s.shot(bayo.page, "gate-list");
  await s.step("The Owner closes the day with one buyer left", "Asked about Jumoke, marked as Didn't come; the gate list ends by itself", async () => {
    await openDay(page, day);
    await button(page, "Close the day").click();
    const closing = sheet(page, "Close this group day?");
    await expect(closing).toContainText("1 buyer isn't marked.");
    await button(closing, `Mark this 1 as "Didn't come"`).click();
    await expect(button(page, "Open it again")).toBeVisible();
    await expect(row(page, bayos[0].name)).toContainText("Didn't come");
    await openDay(bayo.page, day);
    await expect(row(bayo.page, adas[2].name)).toHaveCount(0);
  });
  await s.step("Read the day in numbers", "Booked 4, came without a booking 1, came 3, didn't come 2, not marked 0, 5 people who came in all", async () => {
    const figures = await dayFigures(page);
    expect(figures).toEqual({ Booked: 4, "Came without a booking": 1, Came: 3, "Didn't come": 2, "Not marked": 0, Cancelled: 0, "People who came, in all": 5 });
    return Object.entries(figures).map(([label, count]) => `${label} ${count}`).join(", ");
  });
  await s.shot(page, "closed");
  for (const person of [owner, ada, bayo]) await person.context.close();
});

// ── 102. A rep in charge, a late mark, and how it went ──────────────────────

test("102. A person in charge closes the day, a mark arrives late, and how it went is written afterwards", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "102", "Ada is in charge without the gate list and closes the day; Bayo's tap from before the close arrives after it; “How did it go?” on Today and on the day (Owner/Admin, two sales reps)", PHASE);
  const [owner, ada, bayo] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  let kemi = { id: "", name: "" };
  let lami = { id: "", name: "" };
  let day = "";
  await s.step("The Owner plans a day that is on now, with Ada in charge; each rep adds a buyer", "Ada can close it; she can't mark Bayo's buyer, or see them", async () => {
    await signInAs(owner, OWNER);
    await signInAs(ada, need(state.ada, "the reps of scenario 100"));
    await signInAs(bayo, need(state.bayo, "the reps of scenario 100"));
    [kemi] = await buyersOf(ada, ["Kemi"]);
    [lami] = await buyersOf(bayo, ["Lami"]);
    day = await planDay(owner.page, lagosNow(), { inCharge: `Ada ${state.ada!.lastName}`, place: "QA second gate" });
    await addToDay(ada.page, day, [kemi.name]);
    await added(ada.page, 1, 1);
    await addToDay(bayo.page, day, [lami.name]);
    await added(bayo.page, 1, 1);
    await openDay(ada.page, day);
    await expect(button(ada.page, "Close the day")).toBeVisible();
    await expect(ada.page.getByText(lami.name)).toHaveCount(0);
    await marks(ada.page, "Came", kemi.name);
  }, { critical: true });
  await s.step("Bayo's phone has no network; he taps Came for Lami", "Waiting on his phone", async () => {
    await openDay(bayo.page, day);
    await setOnline(bayo, false);
    await button(bayo.page, `Came: ${lami.name}`).click();
    await expect(row(bayo.page, lami.name)).toContainText("Came. Waiting to be saved");
  });
  await s.step("Ada closes the day", "“1 buyer of another rep isn't marked. Their reps will be asked.”, with no name; closed", async () => {
    // A minute's clock is not needed: the tap is before the close.
    await button(ada.page, "Close the day").click();
    const closing = sheet(ada.page, "Close this group day?");
    await expect(closing).toContainText("1 buyer of another rep isn't marked. Their reps will be asked.");
    await expect(closing).not.toContainText(lami.name);
    await button(closing, "Close the day").click();
    await seeText(ada.page, "Group day closed.");
  });
  await s.step("Bayo's network comes back", "The mark is saved, as tapped before the close; the timeline says it was saved later", async () => {
    await setOnline(bayo, true);
    await expect(row(bayo.page, lami.name)).not.toContainText("Waiting to be saved", { timeout: 60_000 });
    // Refused, it would also stop waiting: the day would say why.
    await expect(bayo.page.getByText(/when this was tapped|Their mark stands/).filter(shown)).toHaveCount(0);
    await expect(row(bayo.page, lami.name)).toContainText("Came");
    await bayo.page.goto(`/buyers/${lami.id}`);
    await seeText(bayo.page, /^Tapped .+, saved later$/);
  });
  await s.step("Bayo opens Today", "Lami's row: “Came on …. How did it go?”; saved in place, and the row goes", async () => {
    const { page } = bayo;
    await page.goto("/today");
    const listed = page.getByRole("listitem").filter({ hasText: lami.name }).filter(shown);
    await expect(listed).toContainText(/Came on .+\. How did it go\?/);
    const closed = listed.getByRole("button", { expanded: false }).first();
    if (await closed.count()) await closed.click();
    await button(listed, "How did it go?").click();
    const outcome = page.getByRole("form", { name: "How did it go?" }).filter(shown);
    await field(outcome, "Interest").selectOption({ label: "Very interested" });
    await button(outcome, "Save outcome").click();
    await button(page, "Not now").click();
    await expect(listed).toHaveCount(0);
  });
  await s.step("Ada writes how it went with Kemi, from the closed day's page", "The count of those with nothing written goes from 1 to none", async () => {
    await openDay(ada.page, day);
    await seeText(ada.page, "1 who came has nothing written yet about how it went.");
    await button(ada.page, `How did it go with ${kemi.name}?`).click();
    await s.shot(ada.page, "how-did-it-go");
    const outcome = ada.page.getByRole("form", { name: "How did it go?" }).filter(shown);
    await field(outcome, "Notes (optional)").fill("Wants a corner plot.");
    await button(outcome, "Save outcome").click();
    await seeText(ada.page, `Saved how it went with ${kemi.name}.`);
    await expect(ada.page.getByText(/nothing written yet/).filter(shown)).toHaveCount(0);
  });
  for (const person of [owner, ada, bayo]) await person.context.close();
});

// ── 103. The figures of Phase 7 ─────────────────────────────────────────────

test("103. A group day moves the right figures on Performance, and no other", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "103", "The Owner notes every figure, then books, marks, undoes and writes the outcome of a group day: only the inspections move (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  let now: Figures = {};
  let day = "";
  let people: { id: string; name: string }[] = [];
  const step = (what: string, by: Figures, act: () => Promise<unknown>) =>
    s.step(what, Object.keys(by).length ? `Only this moves: ${said(by)}` : "Nothing moves", async () => {
      await act();
      now = await expectMoved(page, now, by);
      return said(by) || "Nothing moved.";
    });
  await s.step("Two qualified buyers and a day that is on now; note every figure", "Sales and Collections, this month", async () => {
    await signInAs(owner, OWNER);
    people = await buyersOf(owner, ["Musa", "Ngozi"], { stage: "qualified" });
    need(state.estate, "the QA estate of scenario 98");
    day = await planDay(page, lagosNow());
    now = await readFigures(page);
  }, { critical: true });
  await step("Put both on the day", { inspections_booked: 2 }, async () => {
    await addToDay(page, day, people.map(({ name }) => name));
    await added(page, 2, 2);
  });
  await step("Mark Musa as Came", { inspections_completed: 1 }, async () => {
    await openDay(page, day);
    await marks(page, "Came", people[0].name);
  });
  await step("Undo it", { inspections_completed: -1 }, async () => {
    await openDay(page, day);
    await button(page, `Undo the mark on ${people[0].name}`).click();
    await expect(button(page, `Came: ${people[0].name}`)).toBeVisible();
  });
  await step("Mark Musa as Came again, and Ngozi as Didn't come", { inspections_completed: 1 }, async () => {
    await openDay(page, day);
    await marks(page, "Came", people[0].name);
    await marks(page, "Didn't come", people[1].name);
  });
  await step("Write how it went, and close the day", {}, async () => {
    await openDay(page, day);
    await button(page, `How did it go with ${people[0].name}?`).click();
    const outcome = page.getByRole("form", { name: "How did it go?" }).filter(shown);
    await field(outcome, "Interest").selectOption({ label: "Interested" });
    await button(outcome, "Save outcome").click();
    await seeText(page, `Saved how it went with ${people[0].name}.`);
    await button(page, "Close the day").click();
    await button(sheet(page, "Close this group day?"), "Close the day").click();
    await seeText(page, "Group day closed.");
  });
  await owner.context.close();
});

// ── 104. Who sees what ──────────────────────────────────────────────────────

test("104. Another rep, the old rep, another company, an empty one, and an error", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "104", "Bayo types the address of Ada's receipt, statement and day; Ada after her buyer moved to Bayo; another company; a new company with nothing; an API that doesn't answer (all roles)", PHASE);
  const [owner, ada, bayo] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  let mine = { buyerPath: "", payment: "", name: "", number: "", receiptId: "" };
  // What each address answers, on screen and through the API: never a name or an amount.
  const closedTo = async (person: Person) => {
    for (const path of [`${mine.payment}/receipt`, `${mine.buyerPath}/statement`]) {
      await person.page.goto(path);
      await seeText(person.page, /not found/i);
      for (const secret of [mine.name, mine.number, "1,234,000"]) await expect(person.page.getByText(secret)).toHaveCount(0);
    }
    const api = apiAs(person);
    const reads = await Promise.all([`${mine.payment}/issued-receipts`, `/issued-receipts/${mine.receiptId}/file`, `${mine.buyerPath}/statement`].map(async (path) => (await api.get(path)).status()));
    expect(reads).toEqual([404, 404, 404]);
    expect((await api.write("post", `${mine.payment}/issued-receipts`, {})).status()).toBe(404);
  };
  await s.step("Ada's buyer pays ₦1,234,000, and Ada makes the receipt", "Ada reads the receipt and the statement", async () => {
    await signInAs(owner, OWNER);
    await signInAs(ada, need(state.ada, "the reps of scenario 100"));
    await signInAs(bayo, need(state.bayo, "the reps of scenario 100"));
    const [buyer] = await buyersOf(ada, ["Sola"]);
    const { payment } = await made(owner, "/payments", { buyerId: buyer.id, amountMinor: 1_234_000 * NAIRA, paidAt: lagosDay(), method: "bank_transfer", reference: `QA ${ID} ${letters()}` });
    await made(owner, `/payments/${payment.id}/confirm`, {});
    await ada.page.goto(`/payments/${payment.id}/receipt`);
    await button(ada.page, "Make the receipt").click();
    await expect(paperOf(ada.page, /^Receipt number/)).toContainText(naira(1_234_000));
    const { receipts } = await readApi(ada.context.request, `/payments/${payment.id}/issued-receipts`);
    mine = { buyerPath: `/buyers/${buyer.id}`, payment: `/payments/${payment.id}`, name: buyer.name, number: receipts[0].number, receiptId: receipts[0].id };
    await ada.page.goto(`${mine.buyerPath}/statement`);
    await expect(paperOf(ada.page, /^As at/)).toContainText(naira(1_234_000));
  }, { critical: true });
  await s.step("Bayo types the addresses of the receipt and the statement, and asks the API", "“Not found” every time", () => closedTo(bayo));
  await s.step("Bayo opens the day of scenario 101, and tries to change, cancel and close it", "His own buyer only; no Owner's buttons; 403 from the API", async () => {
    const path = need(state.day, "the day of scenario 101");
    await openDay(bayo.page, path);
    await expect(row(bayo.page, "QA Jumoke")).toHaveCount(1);
    await expect(bayo.page.getByText(/QA (Gbenga|Halima|Idris|Peju)/)).toHaveCount(0);
    for (const name of ["Cancel the day", "Who can mark everyone", "Open it again"]) await expect(button(bayo.page, name)).toHaveCount(0);
    const api = `/inspection-days/${idIn(path)}`;
    const statuses = [await apiAs(bayo).write("post", `${api}/cancel`, { reason: "QA" }), await apiAs(bayo).write("post", `${api}/reopen`, {}), await apiAs(bayo).write("patch", api, { version: 1, startsAt: new Date().toISOString(), meetingPoint: "QA", inChargeUserId: (await readApi(bayo.context.request, "/auth/me")).user.id })].map((res) => res.status());
    expect(statuses.every((status) => status === 403), statuses.join()).toBe(true);
  });
  await s.step("The Owner moves Ada's buyer to Bayo", "Now Bayo reads the receipt and the statement, and Ada finds neither", async () => {
    await owner.page.goto(mine.buyerPath);
    await assignTo(owner.page, state.bayo!);
    await bayo.page.goto(`${mine.payment}/receipt`);
    await expect(paperOf(bayo.page, /^Receipt number/)).toContainText(mine.number);
    await closedTo(ada);
  });
  await s.step("The Owner of Second Homes Ltd types our receipt, statement and day", "“Not found” for each, on screen and from the API", async () => {
    const other = await newPerson(browser, testInfo);
    await signInAs(other, OTHER);
    await closedTo(other);
    await other.page.goto(state.day!);
    await seeText(other.page, /not found/i);
    expect((await apiAs(other).get(`/inspection-days/${idIn(state.day!)}`)).status()).toBe(404);
    await other.context.close();
  });
  const fresh = await newPerson(browser, testInfo);
  await s.step("A new company opens Group days", "It says what to do first; no other company's day", async () => {
    await newCompany(fresh.page, `QA Nothing ${testInfo.project.name} ${ID}`, qaEmail("nothing", testInfo.project.name, ID));
    await navTo(fresh.page, "Inspections");
    await link(fresh.page, "Group days").click();
    await seeText(fresh.page, "No group days yet. Plan a day when many buyers visit together.");
  });
  await s.shot(fresh.page, "empty");
  await s.step("The service stops answering while a receipt's file is fetched", "The page says the file didn't come, and Try again fetches it", async () => {
    const { page } = owner;
    await page.route("**/issued-receipts/*/file", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "error", description: "Unavailable" }) }));
    await page.goto(`${mine.payment}/receipt`);
    await seeText(page, "The file didn't come. Check your connection and try again.");
    await page.unroute("**/issued-receipts/*/file");
    await button(page, "Try again").click();
    await expect(page.getByRole("button", { name: /^Download receipt/ }).filter(shown).first()).toBeEnabled();
  });
  for (const person of [owner, ada, bayo, fresh]) await person.context.close();
});

// ── 105. Nothing written; accessibility ─────────────────────────────────────

test("105. Reading changes nothing; every new page can be used by keyboard", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "105", "Opening receipts, statements and group days changes no sale, payment, balance or stage; labels, names and focus on each (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const day = () => need(state.day, "the day of scenario 101");
  const pages = () => [`${state.payment}/receipt`, `${state.buyerPath}/statement`, "/inspections/days", "/inspections/days/new", day()];
  await s.step("Read this run's sale, payments and buyer, open every new page and make a statement, read them again", "The same to the last character", async () => {
    await signInAs(owner, OWNER);
    need(state.salePath, "the sale of scenario 98");
    const read = async () => {
      const everything = JSON.stringify([await readApi(owner.context.request, state.salePath), await readApi(owner.context.request, state.payment!), (await readApi(owner.context.request, state.buyerPath)).buyer]);
      return crypto.createHash("sha256").update(everything).digest("hex");
    };
    const before = await read();
    for (const path of pages()) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }).filter(shown).first()).toBeVisible();
    }
    await made(owner, `${state.buyerPath}/statements`, { asOf: lagosDay() });
    expect(await read()).toBe(before);
  });
  for (const [index, what] of ["the receipt", "the statement", "group days", "planning a day", "a day"].entries()) {
    await s.step(`Tab through ${what}`, "Every field has a label, every button a name, and focus shows", async () => {
      await page.goto(pages()[index]);
      await expect(page.locator("main").getByRole("heading").filter(shown).first()).toBeVisible();
      await expect(page.getByText(/^(Loading|Working out|Getting the file).*…$/).filter(shown)).toHaveCount(0);
      expect(await auditScreen(page)).toEqual({ unlabeled: [], unnamedButtons: [], noFocusStyle: [] });
    });
  }
  await owner.context.close();
});
