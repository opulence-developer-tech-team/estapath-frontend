import crypto from "crypto";
import { Browser, expect, Locator, Page, test, TestInfo } from "@playwright/test";
import { alert, apiAs, auditScreen, greeting, homeAddress, navTo, NEW_PASSWORD, newPerson, nextEmail, notice, openMainAction, Person, qaEmail, resetResults, runId, Scenario, seedPassword, SEEDED } from "./support";
import { lagosDay, letters, readApi, shown } from "./today";

// Phase 7 walkthrough (doc 16): the Owner reads Performance, records things
// through the screens, and the right figure moves by the right amount while
// every other one stays; a rep sees only their own. Runs after phase-6.spec.ts
// on the same stack; numbering carries on from it.
//
// Every buyer, sale, payment and campaign here is a QA record of this run.
// Seeded sales and payments are read as part of the totals, never changed.
// Figures typed for an earlier month are a QA person's, which the reset removes.
test.describe.configure({ mode: "serial" });

const ID = runId();
const PHASE = 7;
const NAIRA = 100;
const OWNER = { email: SEEDED.owner, password: seedPassword, firstName: "Adaeze", isRep: false };
const OTHER = { email: SEEDED.owner2, password: seedPassword, firstName: "Ibrahim", isRep: false };
type Who = typeof OWNER;
interface QaRep extends Who {
  id: string;
  lastName: string;
}
interface QaSale {
  buyerName: string;
  buyerPath: string;
  salePath: string;
}
const state: { estate?: string; estateId?: string; units: string[]; ada?: QaRep; bayo?: QaRep; sale?: QaSale } = { units: [] };
const need = <T,>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`Not run: it needs ${what}, and that step failed.`);
  return value;
};

// ── What a user does ────────────────────────────────────────────────────────

const field = (scope: Page | Locator, label: string | RegExp) => scope.getByLabel(label, { exact: typeof label === "string" }).filter(shown).first();
const button = (scope: Page | Locator, name: string) => scope.getByRole("button", { name, exact: true }).filter(shown).first();
const link = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("link", { name }).filter(shown).first();
const region = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("region", { name }).filter(shown).first();
const form = (page: Page, name: string) => page.getByRole("form", { name }).filter(shown).first();
const heading1 = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name }).filter(shown).first();
const headerText = (page: Page, text: string) => page.locator("header").getByText(text, { exact: true }).filter(shown).first();
const seeText = (scope: Page | Locator, text: string | RegExp) => expect(scope.getByText(text).filter(shown).first()).toBeVisible();
const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;
// The dropdown; the box around it has the same name.
const dates = (page: Page) => page.getByRole("combobox", { name: "Dates" }).filter(shown).first();
const addMonth = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, last))).toISOString().slice(0, 10);
};
let phoneCounter = Date.now() % 8_000_000;
const nextPhone = () => `0809${String(1_000_000 + (++phoneCounter % 8_999_999)).padStart(7, "0")}`;

const signInAs = async (person: Person, who: Who) => {
  const { page } = person;
  await page.goto("/sign-in");
  await field(page, "Email").fill(who.email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(who.password());
  await button(page, "Sign in").click();
  await expect(page).toHaveURL(homeAddress(who.isRep), { timeout: 60_000 }).catch(async (error: Error) => {
    const said = await alert(page).innerText({ timeout: 1_000 }).catch(() => "no message");
    throw new Error(`Still on sign-in (${said}): ${error.message.split("\n")[0]}`);
  });
  await expect(heading1(page, greeting(who.firstName))).toBeVisible();
};

// The Owner invites a QA rep from Team; the rep joins from the emailed link.
const joinAsRep = async (owner: Person, rep: Person, firstName: string, testInfo: TestInfo): Promise<QaRep> => {
  const email = qaEmail(`figures-${firstName.toLowerCase()}`, testInfo.project.name, `${ID}${letters().toLowerCase()}`);
  const lastName = letters();
  await navTo(owner.page, "Team");
  await field(owner.page, "Email").fill(email);
  await field(owner.page, "First name (optional)").fill(firstName);
  await button(owner.page, "Send invitation").click();
  await expect(notice(owner.page)).toContainText(`Invitation sent to ${email}.`);
  const { link: invited } = await nextEmail(email, 0);
  await rep.page.goto(invited!);
  await field(rep.page, "Last name").fill(lastName);
  await field(rep.page, "Password").fill(NEW_PASSWORD);
  await field(rep.page, "Confirm password").fill(NEW_PASSWORD);
  await button(rep.page, "Join team").click();
  await expect(rep.page).toHaveURL(homeAddress(true), { timeout: 60_000 });
  const { user } = await readApi(rep.context.request, "/auth/me");
  return { email, password: () => NEW_PASSWORD, firstName, lastName, isRep: true, id: user.id };
};

// An Owner's form has "Me" chosen under Assign to; a rep is picked by name.
const addBuyer = async (page: Page, name: string, rep?: QaRep) => {
  await page.goto("/buyers/new");
  await expect(heading1(page, "Add a buyer")).toBeVisible();
  await field(page, "Full name").fill(name);
  await field(page, "Phone number").fill(nextPhone());
  await field(page, "Where did they come from?").selectOption({ label: "Referral" });
  if (rep) await field(page, "Assign to").selectOption({ label: `${rep.firstName} ${rep.lastName}` });
  await button(page, "Add buyer").click();
  await expect(heading1(page, name)).toBeVisible();
  return new URL(page.url()).pathname;
};
const assignTo = async (page: Page, rep: QaRep) => {
  const assignment = region(page, "Assigned to");
  await field(assignment, "Assign to").selectOption({ label: `${rep.firstName} ${rep.lastName}` });
  await button(assignment, "Assign").click();
  await expect(assignment).toContainText(`${rep.firstName} ${rep.lastName}`);
};
const moveStage = async (page: Page, to: string) => {
  const stage = region(page, "Stage");
  await field(stage, "Move to").selectOption({ label: to });
  await button(stage, "Move").click();
  await expect(headerText(page, to)).toBeVisible();
  await expect(page.getByText(`Moved to ${to}.`).first()).toBeVisible();
};
const recordSale = async (page: Page, unit: string, price: number, today: string) => {
  await openMainAction(page, "Record a sale");
  const sale = form(page, "Record a sale");
  await field(sale, "Estate").selectOption({ label: need(state.estate, "the QA estate") });
  await field(sale, "Unit").selectOption({ label: `${unit} · ${naira(price)}` });
  await field(sale, "How they pay").selectOption({ label: "Plan: QA 4 months" });
  await field(sale, "Sale date").fill(today);
  await field(sale, "First instalment due").fill(addMonth(today));
  await button(sale, "Show the schedule").click();
  await expect(region(sale, "The schedule").getByRole("listitem")).toHaveCount(6);
  await button(sale, "Save the sale").click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  await expect(heading1(page, `Unit ${unit}`)).toBeVisible();
  return new URL(page.url()).pathname;
};
const recordPayment = async (page: Page, salePath: string, amount: number) => {
  await page.goto(salePath);
  await link(region(page, "Payments"), "Record a payment").click();
  const payment = form(page, "Record a payment");
  await field(payment, "Amount (NGN)").fill(String(amount));
  await field(payment, "How it was paid").selectOption({ label: "Bank transfer" });
  await field(payment, "Reference (optional)").fill(`QA ${ID} ${crypto.randomBytes(3).toString("hex")}`);
  await field(payment, "Sender's name (optional)").fill("QA Sender");
  await button(payment, "Save the payment").click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(headerText(page, "Waiting to be verified")).toBeVisible();
  return new URL(page.url()).pathname;
};
const confirmHere = async (page: Page) => {
  await button(page, "Confirm").click();
  await expect(page.getByRole("status").filter({ hasText: "Payment confirmed." }).filter(shown).first()).toBeVisible();
};
const saleFigure = async (page: Page, salePath: string, label: string) => {
  if (new URL(page.url()).pathname !== salePath) await page.goto(salePath);
  return amountIn(await region(page, "Where it stands").getByText(label, { exact: true }).locator("..").innerText());
};

// ── Reading Performance ─────────────────────────────────────────────────────

const card = (page: Page, metric: string) => page.locator(`[data-metric="${metric}"]`).filter(shown);
const amountIn = (text: string) => Number((/₦([\d,]+(?:\.\d+)?)/.exec(text)?.[1] ?? "").replace(/,/g, "") || NaN);
const open = async (page: Page, section: string, query = "") => {
  await page.goto(`/performance?section=${section}${query}`);
  await expect(page.locator("[data-metric], table, dl, h2").filter(shown).first()).toBeVisible();
  await expect(page.getByText("Adding up your figures…").filter(shown)).toHaveCount(0);
};

/**
 * Every figure on Sales and Collections, as the screen writes them. A card
 * that isn't there (no refunds, nothing waiting) is 0, as the screen means.
 */
type Figures = Record<string, number>;
const FIGURES = {
  sales: ["enquiries", "qualified", "inspections_booked", "inspections_completed", "purchases", "sales_value", "overdue_follow_ups"],
  collections: ["collected", "refunded", "outstanding", "overdue", "overdue_buyers", "waiting_to_be_verified"],
};
const readFigures = async (page: Page, query = ""): Promise<Figures> => {
  const figures: Figures = {};
  for (const [section, metrics] of Object.entries(FIGURES)) {
    await open(page, section, query);
    await expect(card(page, section === "sales" ? "overdue_follow_ups" : "collected")).toBeVisible();
    for (const metric of metrics) {
      const number = card(page, metric).locator("a.tabular-nums, p.tabular-nums");
      figures[metric] = (await number.count()) ? Number((await number.innerText()).replace(/[^\d.]/g, "")) : 0;
    }
  }
  return figures;
};
// The figures named moved by these amounts, and not one of the others did.
const expectMoved = async (page: Page, before: Figures, by: Partial<Figures>, query = "") => {
  const after = await readFigures(page, query);
  const moved = Object.fromEntries(Object.keys(before).flatMap((key) => (after[key] === before[key] ? [] : [[key, Math.round((after[key] - before[key]) * 100) / 100]])));
  expect(moved).toEqual(by);
  return after;
};
const said = (by: Figures) => Object.entries(by).map(([key, amount]) => `${key.replace(/_/g, " ")} ${amount > 0 ? "+" : "−"}${Math.abs(amount).toLocaleString("en")}`).join(", ");
const noSideways = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 90. The right figure moves, and no other ────────────────────────────────

test("90. Each thing recorded moves its own figure", async ({ browser }: { browser: Browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "90", "The Owner notes the figures, records an enquiry, a visit, a sale and payments through the screens, and after each one the right figure moves by the right amount and no other moves (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const today = lagosDay();
  const name = `QA Figures ${letters()} ${ID}`;
  let now: Figures = {};
  let buyerPath = "";
  let salePath = "";
  const step = (what: string, by: Figures, act: () => Promise<unknown>, critical = false) =>
    s.step(what, `Only this moves: ${said(by)}`, async () => {
      await act();
      now = await expectMoved(page, now, by);
      return said(by);
    }, { critical });

  await s.step("Sign in as the Owner; a QA estate with four plots and a plan", "The dashboard", async () => {
    await signInAs(owner, OWNER);
    const api = apiAs(owner);
    const made = async (path: string, data: unknown) => {
      const res = await api.write("post", path, data);
      expect(res.status(), path).toBe(201);
      return (await res.json()).data;
    };
    state.estate = `QA Figures ${testInfo.project.name} ${ID}`;
    state.estateId = (await made("/estates", { name: state.estate, location: { region: "Lagos", city: "Epe" }, description: "Walkthrough figures." })).estate.id;
    for (const [label, price] of [["F-1", 10_000_000], ["F-2", 10_000_000], ["F-3", 12_345_678_900], ["F-4", 10_000_000]] as const) {
      await made("/units", { estateId: state.estateId, label, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: price * NAIRA });
      state.units.push(label);
    }
    await made("/payment-plans", { estateId: state.estateId, name: "QA 4 months", depositType: "fixed", depositMinor: 2_000_000 * NAIRA, instalmentCount: 4, instalmentAmountRule: "equal_split", frequency: "monthly" });
  }, { critical: true });
  await s.step("Open Performance from the menu and note every figure", "Sales and Collections, this month", async () => {
    await navTo(page, "Performance");
    await expect(heading1(page, "Performance")).toBeVisible();
    now = await readFigures(page);
    return Object.entries(now).map(([key, value]) => `${key.replace(/_/g, " ")} ${value.toLocaleString("en")}`).join(", ");
  }, { critical: true });
  await s.shot(page, "collections");

  await step("Add an enquiry", { enquiries: 1 }, async () => {
    buyerPath = await addBuyer(page, name);
  }, true);
  await step("Move the buyer to Qualified", { qualified: 1 }, async () => {
    await page.goto(buyerPath);
    await moveStage(page, "Qualified");
  });
  await step("Book a site visit for today", { inspections_booked: 1 }, async () => {
    await page.goto(buyerPath);
    const visits = region(page, "Inspections");
    await button(visits, "Book inspection").click();
    await field(visits, "Estate").selectOption({ label: state.estate! });
    await field(visits, "Kind").selectOption({ label: "Site visit" });
    await field(visits, "When").fill(`${today}T00:30`);
    await button(visits, "Book").click();
    await expect(visits.getByRole("listitem").first()).toContainText("Booked");
  });
  await step("Mark the visit Completed", { inspections_completed: 1 }, async () => {
    await page.goto(buyerPath);
    const visit = region(page, "Inspections").getByRole("listitem").first();
    await button(visit, "Completed").click();
    const outcome = visit.getByRole("form", { name: "How did it go?" });
    await field(outcome, "Interest").selectOption({ label: "Very interested" });
    await button(outcome, "Save outcome").click();
    await expect(visit).toContainText("Interest: Very interested");
  });
  await step("Record a ₦10,000,000 sale", { purchases: 1, sales_value: 10_000_000, outstanding: 10_000_000 }, async () => {
    await page.goto(buyerPath);
    salePath = await recordSale(page, state.units.shift()!, 10_000_000, today);
    state.sale = { buyerName: name, buyerPath, salePath };
  }, true);
  let deposit = "";
  await step("Record a ₦2,000,000 payment", { waiting_to_be_verified: 2_000_000 }, async () => {
    deposit = await recordPayment(page, salePath, 2_000_000);
  });
  await step("Confirm it", { collected: 2_000_000, outstanding: -2_000_000, waiting_to_be_verified: -2_000_000 }, async () => {
    await page.goto(deposit);
    await confirmHere(page);
  });
  let second = "";
  await step("Record and confirm another, ₦1,500,000", { collected: 1_500_000, outstanding: -1_500_000 }, async () => {
    second = await recordPayment(page, salePath, 1_500_000);
    await confirmHere(page);
  });
  await step("Reverse ₦500,000 of the second one", { collected: -500_000, outstanding: 500_000 }, async () => {
    await page.goto(second);
    await link(page, "Reverse: the money never came").click();
    const reverse = form(page, "Reverse the payment");
    await field(reverse, "Amount to reverse (NGN)").fill("500000");
    await field(reverse, "Why is it being reversed?").fill("Part of the transfer was recalled by the bank");
    await button(reverse, "Reverse the payment").click();
    await expect(headerText(page, "Partly reversed")).toBeVisible();
  });
  await s.step("Read the sale's own page", "Paid ₦3,000,000, balance ₦7,000,000: what Performance moved by", async () => {
    const [paid, balance] = [await saleFigure(page, salePath, "Paid"), await saleFigure(page, salePath, "Balance")];
    expect([paid, balance]).toEqual([3_000_000, 7_000_000]);
    return `Paid ${naira(paid)}, balance ${naira(balance)}.`;
  });
  await s.step("Read the Collections page beside Performance", "The same money collected, waiting and overdue, to the kobo", async () => {
    await navTo(page, "Collections");
    const figures = region(page, "Collections figures");
    await expect(figures).toBeVisible();
    const { totals } = await readApi(owner.context.request, "/collections");
    for (const [metric, minor] of [["collected", totals.collectedMinor], ["overdue", totals.overdueMinor], ["waiting_to_be_verified", totals.pendingMinor]] as const) expect(now[metric], metric).toBe(minor / 100);
    await expect(figures).toContainText(naira(now.collected));
    if (now.overdue) await expect(figures).toContainText(naira(now.overdue));
    return `Collected ${naira(now.collected)}, overdue ${naira(now.overdue)}, waiting ${naira(now.waiting_to_be_verified)} on both.`;
  });
  await s.step("Read the dashboard's enquiries card", "The same number as Performance, and it opens the same list", async () => {
    await navTo(page, "Home");
    const enquiries = page.locator("a[href*='metric=enquiries']").filter(shown).first();
    await expect(enquiries).toContainText(now.enquiries.toLocaleString("en"));
    await enquiries.click();
    await expect(page.getByTestId("metric-count").filter(shown)).toHaveText(new RegExp(`^${now.enquiries.toLocaleString("en")} `));
  });
  await s.step("A ₦12,345,678,900 sale: read it on the page", "The exact amount added, on one line, and nothing scrolls sideways", async () => {
    await page.goto(await addBuyer(page, `QA Large ${letters()} ${ID}`));
    const [f2, large] = [state.units.shift()!, state.units.shift()!];
    state.units.push(f2);
    await recordSale(page, large, 12_345_678_900, today);
    const before = now;
    now = await readFigures(page);
    expect(Math.round(now.sales_value - before.sales_value)).toBe(12_345_678_900);
    expect(Math.round(now.outstanding - before.outstanding)).toBe(12_345_678_900);
    await noSideways(page);
    await open(page, "sales");
    await noSideways(page);
    const box = await card(page, "sales_value").locator("a.tabular-nums").boundingBox();
    expect(box!.height, "one line").toBeLessThan(60);
    return `Sales value ${naira(now.sales_value)}.`;
  });
  await s.shot(page, "sales");
  await owner.context.close();
});

// ── 91. Dates, and the list behind a figure ─────────────────────────────────

test("91. Dates, and the list behind each figure", async ({ browser }, testInfo) => {
  test.setTimeout(30 * 60_000);
  const s = new Scenario(testInfo, "91", "The Owner changes the dates and opens the list behind each figure: as many rows as the figure says, adding up to it (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await s.step("Sign in and open Performance", "This month", async () => {
    await signInAs(owner, OWNER);
    await navTo(page, "Performance");
    await expect(dates(page)).toHaveValue("this_month");
  }, { critical: true });
  await s.step("Choose Last month, then Last 3 months, then This year", "The address and the dates line follow each choice", async () => {
    const lines: string[] = [];
    for (const [label, value] of [["Last month", "last_month"], ["Last 3 months", "last_3_months"], ["This year", "this_year"]]) {
      await dates(page).selectOption({ label });
      await expect(page).toHaveURL(/from=\d{4}-\d{2}-\d{2}/);
      await expect(dates(page)).toHaveValue(value);
      lines.push(`${label}: ${await region(page, "Dates").locator("p").first().innerText()}`);
    }
    return lines.join(" ");
  });
  await s.step("Choose dates by hand: first the wrong way round, then today only", "“The first day can't be after the last.”, then today's figures, with this run's enquiries", async () => {
    await dates(page).selectOption({ label: "Choose dates" });
    await field(page, "First day").fill(lagosDay());
    await field(page, "Last day").fill(lagosDay(-2));
    await button(page, "Show these dates").click();
    await expect(alert(page)).toContainText("after the last");
    await field(page, "Last day").fill(lagosDay());
    await button(page, "Show these dates").click();
    await expect(page).toHaveURL(new RegExp(`from=${lagosDay()}&to=${lagosDay()}`));
    await expect(card(page, "enquiries")).toBeVisible();
  });
  await s.step("Type dates in the address that don't exist", "It says to use real dates", async () => {
    await page.goto("/performance?from=2026-02-31&to=2026-03-01");
    await seeText(page, /real date/);
  });
  const lists: [string, string, string, boolean][] = [
    ["sales", "enquiries", "Enquiries", false],
    ["sales", "inspections_booked", "Inspections booked", false],
    ["sales", "purchases", "Purchases", false],
    ["collections", "collected", "Collected", true],
    ["collections", "outstanding", "Outstanding", true],
    ["collections", "overdue", "Overdue", true],
  ];
  for (const [section, metric, label, isMoney] of lists) {
    await s.step(`Tap ${label} and count the rows`, isMoney ? "The rows add up to the figure" : "As many rows as the figure says", async () => {
      await open(page, section);
      const number = card(page, metric).locator("a.tabular-nums, p.tabular-nums");
      const value = Number((await number.innerText()).replace(/[^\d.]/g, ""));
      if (!value) return "0: nothing to open.";
      await number.click();
      await expect(heading1(page, label)).toBeVisible();
      const count = Number((await page.getByTestId("metric-count").filter(shown).innerText()).replace(/,/g, "").match(/\d+/)![0]);
      const rows = page.getByRole("list", { name: label }).filter(shown).getByRole("listitem");
      await expect(rows.first()).toBeVisible();
      while ((await rows.count()) < count) {
        const seen = await rows.count();
        await button(page, "Show more").click();
        await expect(rows).not.toHaveCount(seen);
      }
      await expect(rows).toHaveCount(count);
      if (!isMoney) expect(count).toBe(value);
      else {
        const amounts = (await rows.allInnerTexts()).map(amountIn);
        expect(Math.round(amounts.reduce((sum, amount) => sum + amount * 100, 0))).toBe(Math.round(value * 100));
      }
      return `${isMoney ? naira(value) : value}: ${count} rows.`;
    });
  }
  await s.shot(page, "list");
  await s.step("Go back from the list", "Collections, with its figures", async () => {
    await link(page, "Back to Collections").click();
    await expect(card(page, "overdue")).toBeVisible();
  });
  await owner.context.close();
});

// ── 92. Reps ────────────────────────────────────────────────────────────────

test("92. A buyer moves to another rep; a rep sees only their own", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "92", "A buyer with a sale and a payment moves to another rep: the money moves, the enquiry and the sale stay. Each rep sees only their own figures, also by typing a colleague's address (Owner/Admin, sales rep)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const [ada, bayo] = [await newPerson(browser, testInfo), await newPerson(browser, testInfo)];
  const { page } = owner;
  const name = `QA Moves ${letters()} ${ID}`;
  let buyerPath = "";
  const of = (rep?: QaRep) => `&person=${need(rep, "the QA rep").id}`;
  await s.step("The Owner invites two reps, Ada and Bayo; both join", "Both have figures of their own, all 0", async () => {
    await signInAs(owner, OWNER);
    state.ada = await joinAsRep(owner, ada, "Ada", testInfo);
    state.bayo = await joinAsRep(owner, bayo, "Bayo", testInfo);
    for (const rep of [state.ada, state.bayo]) {
      await open(page, "sales", of(rep));
      await seeText(page, "Nothing in these dates yet");
    }
  }, { critical: true });
  await s.step("The Owner gives Ada a buyer, a ₦10,000,000 sale and a ₦2,000,000 payment", "Ada: 1 enquiry, 1 purchase, ₦2,000,000 collected, ₦8,000,000 outstanding; Bayo nothing", async () => {
    buyerPath = await addBuyer(page, name, state.ada!);
    const salePath = await recordSale(page, state.units.pop()!, 10_000_000, lagosDay());
    await recordPayment(page, salePath, 2_000_000);
    await confirmHere(page);
    const [hers, his] = [await readFigures(page, of(state.ada)), await readFigures(page, of(state.bayo))];
    expect(hers).toMatchObject({ enquiries: 1, purchases: 1, sales_value: 10_000_000, collected: 2_000_000, outstanding: 8_000_000 });
    expect(Object.values(his).every((value) => value === 0)).toBe(true);
  }, { critical: true });
  await s.step("Ada opens My figures", "Her own, the same as the Owner sees; two sections, no Reps", async () => {
    await ada.page.reload();
    await navTo(ada.page, "My figures");
    await expect(heading1(ada.page, "My figures")).toBeVisible();
    await expect(ada.page.getByRole("navigation", { name: "Sections" }).filter(shown).getByRole("link")).toHaveText(["Sales", "Collections"]);
    expect(await readFigures(ada.page)).toEqual(await readFigures(page, of(state.ada)));
  });
  await s.shot(ada.page, "my-figures");
  await s.step("The Owner moves the buyer to Bayo", "Money: all with Bayo now. Enquiry, purchase and sales value: still Ada's", async () => {
    await page.goto(buyerPath);
    await assignTo(page, state.bayo!);
    const [hers, his] = [await readFigures(page, of(state.ada)), await readFigures(page, of(state.bayo))];
    expect(hers).toMatchObject({ enquiries: 1, purchases: 1, sales_value: 10_000_000, collected: 0, outstanding: 0 });
    expect(his).toMatchObject({ enquiries: 0, purchases: 0, sales_value: 0, collected: 2_000_000, outstanding: 8_000_000 });
    return "Ada: 1 enquiry, 1 purchase, ₦0 collected. Bayo: ₦2,000,000 collected, ₦8,000,000 outstanding.";
  });
  await s.step("Read the Reps section", "One row each, by name, with those figures; it says money follows the buyer's rep today", async () => {
    await open(page, "reps");
    await seeText(page, "Money follows the buyer's rep today. Sales stay with the rep who made them.");
    const { people, everyone, noRep } = await readApi(owner.context.request, "/metrics/reps");
    const names = people.map((person: { name: string }) => person.name);
    expect(names).toEqual([...names].sort((a: string, b: string) => a.localeCompare(b)));
    const total = (key: string) => people.reduce((sum: number, person: Record<string, number>) => sum + person[key], 0) + (noRep?.[key] ?? 0);
    for (const key of ["enquiries", "purchases", "valueMinor", "collectedMinor", "outstandingMinor", "overdueMinor"]) expect(total(key), key).toBe(everyone[key]);
    const shownAll = async () => {
      while (await button(page, "Show more").count()) await button(page, "Show more").click();
    };
    await shownAll();
    await seeText(page, `${state.ada!.firstName} ${state.ada!.lastName}`);
    await noSideways(page);
    return `${people.length} people; every column adds up to Everyone.`;
  });
  await s.shot(page, "reps");
  await s.step("Ada opens the list behind her enquiries", "One row, not named: “A buyer now with another rep”", async () => {
    await open(ada.page, "sales");
    await card(ada.page, "enquiries").locator("a.tabular-nums").click();
    await seeText(ada.page, "A buyer now with another rep");
    await expect(ada.page.getByText(name)).toHaveCount(0);
  });
  await s.step("Ada types Bayo's address, and asks the API for his figures and for Reps, Sources and AI", "Not found, or not allowed, every time; none of his figures", async () => {
    for (const path of [`/performance?person=${state.bayo!.id}`, `/performance?section=collections&person=${state.bayo!.id}`, `/performance/list?metric=collected&person=${state.bayo!.id}`, "/performance?section=reps", "/performance/earlier"]) {
      await ada.page.goto(path);
      await expect(alert(ada.page)).toBeVisible();
      await expect(ada.page.getByText(/2,000,000|8,000,000/).filter(shown)).toHaveCount(0);
    }
    const api = apiAs(ada);
    const statuses = await Promise.all(["/metrics/sales?userId=", "/metrics/collections?userId=", "/metrics/rows?metric=collected&userId="].map(async (path) => (await api.get(`${path}${state.bayo!.id}`)).status()));
    expect(statuses).toEqual([404, 404, 404]);
    const owners = await Promise.all(["reps", "sources", "ai", "baselines"].map(async (path) => (await api.get(`/metrics/${path}`)).status()));
    expect(owners).toEqual([403, 403, 403, 403]);
    return `404 for a colleague's figures, 403 for the Owner's.`;
  });
  for (const person of [owner, ada, bayo]) await person.context.close();
});

// ── 93. Campaigns and what they cost ────────────────────────────────────────

test("93. Ad spend and what each enquiry cost", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "93", "A campaign's ad spend is typed, and Sources says what each enquiry cost (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const name = `QA Cost ${letters()} ${ID}`;
  const costs = () => page.locator("li, tr").filter({ hasText: name }).filter(shown).last();
  await s.step("A QA campaign with no ad spend; open Sources", "“No enquiries yet”, “Add ad spend”, and never ₦0", async () => {
    await signInAs(owner, OWNER);
    const res = await apiAs(owner).write("post", "/campaigns", { name, platform: "tiktok", destinationChannel: "whatsapp", destinationPhone: "0803 100 2000", leadCaptureMethod: "tracked_link" });
    expect(res.status()).toBe(201);
    const { id } = (await res.json()).data.campaign;
    await open(page, "sources");
    await expect(costs()).toContainText("No enquiries yet");
    await expect(costs()).not.toContainText("₦0");
    for (const lead of ["One", "Two", "Three"]) {
      const made = await apiAs(owner).write("post", "/buyers", { name: `QA Lead ${lead} ${letters()}`, phone: nextPhone(), source: "facebook", campaignId: id, confirmSimilar: true });
      expect(made.status()).toBe(201);
    }
  }, { critical: true });
  await s.step("Tap Add ad spend, type ₦100,000, save", "₦33,333 per enquiry: 100,000 ÷ 3 to the nearest naira; “No sales yet”", async () => {
    await costs().getByRole("link", { name: `Add ad spend for ${name}` }).click();
    await page.getByRole("textbox", { name: /ad spend/i }).filter(shown).fill("100000");
    await page.getByRole("button", { name: /^save/i }).filter(shown).click();
    await expect(heading1(page, name)).toBeVisible();
    await open(page, "sources");
    for (const text of ["₦100,000", "₦33,333", "3 enquiries", "No sales yet"]) await expect(costs()).toContainText(text);
    await noSideways(page);
  });
  await s.step("Add up the sources and the campaigns", "Each table adds up to the company's figures", async () => {
    const { sources, campaigns, noCampaign, everything } = await readApi(owner.context.request, "/metrics/sources");
    for (const key of ["enquiries", "purchases", "valueMinor", "collectedMinor"]) {
      const sum = (rows: Record<string, number>[]) => rows.reduce((all, row) => all + row[key], 0);
      expect(sum(sources), key).toBe(everything[key]);
      expect(sum([...campaigns, noCampaign]), key).toBe(everything[key]);
    }
    return `${everything.enquiries} enquiries in both.`;
  });
  await s.shot(page, "sources");
  await owner.context.close();
});

// ── 94. A month from before Estapath ────────────────────────────────────────

test("94. Figures typed for an earlier month", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "94", "The Owner types a QA rep's figures for months before Estapath, corrects them, and reads the comparison; the activity log keeps both (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  let earlier = "";
  let after = { from: "", to: "" };
  const person = () => need(state.bayo, "the QA rep of scenario 92").id;
  await s.step("Open Bayo's figures for a whole month before Estapath", "“No figures for …”, with Add them to compare", async () => {
    await signInAs(owner, OWNER);
    const { lastMonth } = await readApi(owner.context.request, `/metrics/baselines?userId=${person()}`);
    const [year, month] = lastMonth.split("-").map(Number);
    const at = (add: number) => new Date(Date.UTC(year, month - 1 + add, 1)).toISOString().slice(0, 7);
    earlier = at(-1);
    after = { from: `${lastMonth}-01`, to: new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) };
    await open(page, "sales", `&person=${person()}&from=${after.from}&to=${after.to}`);
    await seeText(page, /No figures for \w+ \d{4}\./);
    await link(page, "Add them to compare").click();
    await expect(heading1(page, "Figures from before Estapath")).toBeVisible();
    await expect(field(page, "Month")).toHaveValue(earlier);
    await expect(field(page, "Whose figures")).toHaveValue(person());
    return `${lastMonth} against ${earlier}.`;
  }, { critical: true });
  await s.step("Type letters, then 24 enquiries and ₦4,000,000 collected", "Refused in words; then saved, and the month reads “24 fewer than”", async () => {
    await field(page, "Enquiries").fill("many");
    await button(page, "Save these figures").click();
    await expect(alert(page)).toContainText("Enquiries: type a whole number");
    await field(page, "Enquiries").fill("24");
    await field(page, "Collected in the month").fill("4,000,000");
    await button(page, "Save these figures").click();
    await expect(page).toHaveURL(/\/performance\?/);
    await open(page, "collections", `&person=${person()}&from=${after.from}&to=${after.to}`);
    await expect(card(page, "collected")).toContainText("₦4,000,000 less than");
    // Left empty: not known, and nothing said.
    await expect(card(page, "outstanding")).not.toContainText("than");
  });
  await s.shot(page, "compared");
  await s.step("Tap Change them and correct it: ₦5,000,000, and take the enquiries away", "₦5,000,000 less; what was typed is still in the boxes", async () => {
    await link(page, "Change them").click();
    await expect(field(page, "Enquiries")).toHaveValue("24");
    await field(page, "Enquiries").fill("");
    await field(page, "Collected in the month").fill("5,000,000");
    await button(page, "Save these figures").click();
    await expect(page).toHaveURL(/section=collections/);
    await expect(card(page, "collected")).toContainText("₦5,000,000 less than");
  });
  await s.step("Read the activity log", "Both changes, old and new, and whose", async () => {
    await page.goto("/settings/activity");
    await seeText(page, new RegExp(`for Bayo ${state.bayo!.lastName}\\. Enquiries: 24 → not known; Collected in the month: \\D*4,000,000 → \\D*5,000,000`));
  });
  await s.step("Ask to type a month Estapath has", "“Estapath already has …”, and the API refuses it too", async () => {
    await page.goto(`/performance/earlier?month=${lagosDay().slice(0, 7)}`);
    await seeText(page, /^Estapath already has/);
    const res = await owner.context.request.put(`${new URL(page.url()).protocol}//localhost:4000/api/v1/metrics/baselines/${lagosDay().slice(0, 7)}`, { headers: { Origin: new URL(page.url()).origin, "Idempotency-Key": crypto.randomUUID() }, data: { version: 0, metrics: { enquiries: 1 } } });
    expect(res.status()).toBe(400);
  });
  await s.shot(page, "form");
  await owner.context.close();
});

// ── 95. AI ──────────────────────────────────────────────────────────────────

test("95. What became of the AI's suggestions", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "95", "The AI drafts a message; the AI section counts it as waiting (Owner/Admin). The stack's AI is the fake provider", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await s.step("A drafted message, not answered yet", "Waiting goes up by one, and no score is shown", async () => {
    await signInAs(owner, OWNER);
    const api = apiAs(owner);
    const made = await api.write("post", "/buyers", { name: `QA Draft ${letters()}`, phone: nextPhone(), source: "whatsapp", confirmSimilar: true });
    const { id } = (await made.json()).data.buyer;
    const before = await readApi(owner.context.request, "/metrics/ai");
    expect((await api.write("post", `/buyers/${id}/message-drafts`, { purpose: "follow_up", language: "en" })).status()).toBe(201);
    await open(page, "ai");
    await seeText(page, `${before.noOne.waiting + 1} still waiting.`);
    await expect(page.getByText(/%|score/i).filter(shown)).toHaveCount(0);
    return `Waiting ${before.noOne.waiting} → ${before.noOne.waiting + 1}.`;
  });
  await s.shot(page, "ai");
  await owner.context.close();
});

// ── 96. Another company, an empty one, and an error ─────────────────────────

test("96. An empty company, another company, and an error", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "96", "A company with nothing recorded, another company asking for ours, and a page that couldn't be read (Owner/Admin)", PHASE);
  const fresh = await newPerson(browser, testInfo);
  await s.step("Sign up a new company and open Performance", "Each section says what will appear; no wall of zeros", async () => {
    const { page } = fresh;
    const email = qaEmail("empty", testInfo.project.name, ID);
    await page.goto("/sign-up");
    await expect(button(page, "Create account")).toBeEnabled();
    await field(page, "Company name").fill(`QA Empty ${testInfo.project.name} ${ID}`);
    await field(page, "First name").fill("Ada");
    await field(page, "Last name").fill("Walker");
    await field(page, "Work email").fill(email);
    await field(page, "Password").fill(NEW_PASSWORD);
    await field(page, "Confirm password").fill(NEW_PASSWORD);
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
    await field(page, "Code").fill((await nextEmail(email, 0)).code!);
    await button(page, "Verify email").click();
    await expect(heading1(page, greeting("Ada"))).toBeVisible();
    await navTo(page, "Performance");
    await seeText(page, "Nothing in these dates yet");
    await s.shot(page, "empty");
    for (const [section, text] of [["collections", "No overdue buyer was reminded in these dates."], ["reps", "Each person's figures appear here"], ["sources", "Campaigns appear here"], ["ai", "When the AI reads a receipt"]] as const) {
      await open(page, section);
      await seeText(page, new RegExp(text));
    }
  });
  await s.step("The Owner of Second Homes Ltd opens Performance, then asks for our rep and our sale", "Their own figures; “Not found.” for ours", async () => {
    const other = await newPerson(browser, testInfo);
    await signInAs(other, OTHER);
    await open(other.page, "sales");
    const mine = need(state.sale, "the sale of scenario 90");
    const { count } = await readApi(other.context.request, "/metrics/rows?metric=purchases");
    const { rows } = await readApi(other.context.request, "/metrics/rows?metric=enquiries");
    expect(JSON.stringify(rows)).not.toContain(mine.buyerName);
    const api = apiAs(other);
    const rep = need(state.ada, "the QA rep of scenario 92").id;
    expect(await Promise.all([`/metrics/sales?userId=${rep}`, `/metrics/collections?userId=${rep}`, `/metrics/baselines?userId=${rep}`].map(async (path) => (await api.get(path)).status()))).toEqual([404, 404, 404]);
    await other.page.goto(`/performance?person=${rep}`);
    await expect(alert(other.page)).toBeVisible();
    await other.context.close();
    return `Second Homes: ${count} purchases of its own; ours not found.`;
  });
  await s.step("The service stops answering while the earlier-figures page opens", "It says so, and Try again reads it", async () => {
    const { page } = fresh;
    await page.route("**/api/v1/metrics/baselines*", (route) => route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ message: "error", description: "Unavailable" }) }));
    await page.goto("/performance/earlier");
    await expect(alert(page)).toBeVisible();
    const words = await alert(page).innerText();
    await page.unroute("**/api/v1/metrics/baselines*");
    await button(page, "Try again").click();
    await expect(field(page, "Enquiries")).toBeVisible();
    return words.replace(/\s+/g, " ");
  });
  await fresh.context.close();
});

// ── 97. Nothing written; accessibility ──────────────────────────────────────

test("97. Reading changes nothing; every section can be used by keyboard", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "97", "Opening every section, list and form changes no sale, payment, balance or stage; labels, names and focus on each (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const PAGES = ["/performance", "/performance?section=collections", "/performance?section=reps", "/performance?section=sources", "/performance?section=ai", "/performance/list?metric=outstanding", "/performance/earlier"];
  await s.step("Read this run's sale and buyer, open every Performance page, read them again", "The same to the last character", async () => {
    await signInAs(owner, OWNER);
    const mine = need(state.sale, "the sale of scenario 90");
    const read = async () => JSON.stringify([await readApi(owner.context.request, mine.salePath), (await readApi(owner.context.request, mine.buyerPath)).buyer]);
    const before = await read();
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 2 }).or(page.getByRole("list")).or(page.locator("form")).filter(shown).first()).toBeVisible();
    }
    expect(crypto.createHash("sha256").update(await read()).digest("hex")).toBe(crypto.createHash("sha256").update(before).digest("hex"));
  });
  for (const path of PAGES) {
    await s.step(`Tab through ${path}`, "Every field has a label, every button a name, and focus shows", async () => {
      await page.goto(path);
      await expect(page.locator("main").getByRole("heading").filter(shown).nth(0)).toBeVisible();
      await expect(page.getByText(/Adding up your figures…|Finding the records…|Finding what was typed…/).filter(shown)).toHaveCount(0);
      expect(await auditScreen(page)).toEqual({ unlabeled: [], unnamedButtons: [], noFocusStyle: [] });
    });
  }
  await owner.context.close();
});
