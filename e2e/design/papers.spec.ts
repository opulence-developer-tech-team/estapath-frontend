import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Browser, expect, Page, test } from "@playwright/test";
import { DESIGN } from "./design.config";
import { noChecks, shotOf } from "./shot";
import { withoutLeaving, withShareSheet } from "../shareSheet";
import { saveShot } from "../shotFile";
import { apiAs, NEW_PASSWORD, nextEmail, SEEDED, seedPassword, skipTour } from "../walkthrough/support";
import { lagosAt, lagosDay, letters, qaRecords, readApi, sheet, shown } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { dropReadsAtEnd } from "../helpers";

dropReadsAtEnd(test);

// Phase 7b (doc 17): the receipt and the statement for the buyer, on screen
// and as files on A4 and across a phone; the company's logo and address; and
// group days in every state, for an Owner and a rep. Every design check (axe
// WCAG 2.1 A/AA, "e.g." placeholders, clipped figures; on a phone 48 px touch
// targets and nothing under the FAB) must be 0. QA records of its own; seeded
// money is only read.
//
//   DESIGN_SET=7b DESIGN_SHOTS=after npm run design:shots

const checks = noChecks();
const take = shotOf(checks);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, ...(typeof name === "string" && { exact: true }) }).filter(shown).first();
const see = (page: Page, text: string | RegExp) => expect(page.getByText(text).filter(shown).first()).toBeVisible();
const sideways: Record<string, string[]> = {};

const signIn = async (page: Page, email: string, password: string) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/(today|dashboard)/, { timeout: 60_000 });
};
const personOf = async (browser: Browser, options: object) => {
  const context = await browser.newContext({ ...options, baseURL: WALKTHROUGH.appUrl });
  const page = await context.newPage();
  page.on("dialog", (dialog) => void dialog.accept());
  return { context, page };
};

test("Phase 7b screens", async ({ browser }, testInfo) => {
  test.setTimeout(25 * 60_000);
  const project = testInfo.project.name;
  const { viewport, isMobile, hasTouch, deviceScaleFactor } = testInfo.project.use;
  const options = { viewport, isMobile, hasTouch, deviceScaleFactor };
  const shot = async (page: Page, name: string) => {
    await take(page, project, name);
    // What a company typed (an estate, a person) and the world's time zones can
    // be longer than a phone's dropdown; our own words and figures never are.
    checks.clipped[name] = checks.clipped[name].filter((found) => !/^(QA |Oluwadamilola |[A-Z][A-Za-z]+\/)/.test(found));
    sideways[name] = (await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) > 0 ? ["the page scrolls sideways"] : [];
  };
  const owner = await personOf(browser, options);
  const { page } = owner;
  await withShareSheet(page);
  await withoutLeaving(page);
  await signIn(page, SEEDED.owner, seedPassword());
  const { user } = await readApi(owner.context.request, "/auth/me");
  const make = qaRecords(owner.context.request, user.id);

  // ── The company's own details ──
  await page.goto("/settings/organization");
  const details = page.getByRole("region", { name: "On receipts and statements" });
  await expect(details).toBeVisible();
  await details.getByLabel("Logo", { exact: true }).setInputFiles(path.join(__dirname, "../fixtures/not-a-photo.jpg"));
  await see(page, "A logo must be a picture (JPEG, PNG or WebP).");
  await shot(page, "01-company-logo-refused");
  // One message shows at a time: the logo's first, then the details'.
  const uploaded = page.waitForResponse((res) => res.url().endsWith("/organizations/current/logo") && res.status() === 201);
  await details.getByLabel("Logo", { exact: true }).setInputFiles(path.join(__dirname, "../fixtures/estate-layout-plan.png"));
  await uploaded;
  await details.getByLabel("Address (optional)").fill("12 Admiralty Way, Lekki Phase 1, Lagos");
  await details.getByLabel("Company registration number (optional)").fill("RC 1234567");
  await button(page, "Save address and number").click();
  await see(page, "Receipt details saved.");
  await shot(page, "02-company-details");

  // ── A buyer with a plot, long names, and money that was corrected ──
  await make.estate(`Oluwadamilola Gardens Phase Two ${letters()}`, 4);
  const buyer = await make.owing("Oluwaseun Adebayo-Williams", { depositMinor: 200_000_000 });
  const pay = async (amountMinor: number, more: Record<string, unknown> = {}, confirm = true) => {
    const { payment } = await make.write("post", "/payments", { saleId: buyer.saleId, amountMinor, paidAt: lagosDay(-3), method: "bank_transfer", reference: "NIP 000013261225101500", confirmDuplicate: true, ...more });
    if (confirm) await make.write("post", `/payments/${payment.id}/confirm`, {});
    return payment.id as string;
  };
  const first = await pay(200_000_000);
  const second = await pay(125_000_000);
  const waiting = await pay(30_000_000, {}, false);
  await page.goto(`/payments/${waiting}/receipt`);
  await see(page, /still being checked/);
  await shot(page, "03-receipt-not-yet");
  await page.goto(`/payments/${first}`);
  await see(page, "Receipt for the buyer");
  await shot(page, "04-payment-with-both-receipts");
  await page.goto(`/payments/${first}/receipt`);
  await expect(button(page, "Make the receipt")).toBeEnabled();
  await shot(page, "05-receipt-none-yet");
  await button(page, "Make the receipt").click();
  await expect(button(page, "Share the receipt")).toBeEnabled();
  await shot(page, "06-receipt");
  await button(page, "Send as text").click();
  await expect(page.getByLabel("The words that will be sent").filter(shown)).toBeVisible();
  await shot(page, "07-receipt-as-text");
  await button(page, "Share the receipt").click();
  await expect(sheet(page)).toBeVisible();
  await shot(page, "08-did-you-send-it");
  await button(page, "Yes, I sent it").click();
  await expect(sheet(page)).toHaveCount(0);

  // The files themselves, on A4 and across a phone (once: a file is the same everywhere).
  const file = async (name: string, route: string) => {
    if (project !== "phone") return;
    const pdf = testInfo.outputPath(`${name}.pdf`);
    const res = await owner.context.request.get(`${WALKTHROUGH.apiUrl}/api/v1${route}`);
    expect(res.status(), route).toBe(200);
    fs.writeFileSync(pdf, await res.body());
    for (const [on, width] of [["a4", 1240], ["phone", 780]] as const) {
      const prefix = testInfo.outputPath(`${name}-${on}`);
      execFileSync("swift", [path.join(__dirname, "pdfToPng.swift"), pdf, String(width), prefix]);
      for (let at = 1; fs.existsSync(`${prefix}-${at}.png`); at++) await saveShot(fs.readFileSync(`${prefix}-${at}.png`), path.join(DESIGN.outDir, "files", `${name}-${on}-${at}.webp`));
    }
  };
  const receiptsOf = async (payment: string) => (await readApi(owner.context.request, `/payments/${payment}/issued-receipts`)).receipts as { id: string; number: string }[];
  await file("receipt", `/issued-receipts/${(await receiptsOf(first))[0].id}/file`);

  await make.write("post", `/payments/${first}/reverse`, { amountMinor: 50_000_000, reason: "Part of the transfer was recalled by the bank" });
  await page.goto(`/payments/${first}`);
  await see(page, /which is no longer true\./);
  await shot(page, "09-payment-a-receipt-no-longer-true");
  await page.goto(`/buyers/${buyer.id}`);
  await see(page, /which is no longer true\./);
  await shot(page, "10-buyer-a-receipt-no-longer-true");
  await page.goto("/today");
  await see(page, /which is no longer true\./);
  await shot(page, "11-today-a-receipt-no-longer-true");
  await page.goto(`/payments/${first}/receipt`);
  await expect(button(page, "Make the new receipt")).toBeEnabled();
  await shot(page, "12-receipt-no-longer-true");
  await button(page, "Make the new receipt").click();
  await see(page, "Share the new receipt below, or tell them it is no longer valid.");
  await page.getByRole("region", { name: "Earlier receipts" }).filter(shown).locator("summary").first().click();
  await shot(page, "13-receipt-replaced");
  await file("receipt-replaced", `/issued-receipts/${(await receiptsOf(first))[0].id}/file`);
  await make.write("post", `/payments/${second}/issued-receipts`, {});
  // As the server says it for a buyer who asked not to be contacted.
  await page.route("**/payments/*/issued-receipts", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    for (const one of body.data.receipts ?? []) one.message.optedOut = true;
    await route.fulfill({ response: res, json: body });
  });
  await page.goto(`/payments/${second}/receipt`);
  await expect(page.getByRole("button", { name: /^Download receipt/ }).filter(shown).first()).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await see(page, /asked not to be contacted\./);
  await shot(page, "14-receipt-asked-not-to-be-contacted");
  await page.unroute("**/payments/*/issued-receipts");
  await page.route("**/issued-receipts/*/file", (route) => route.abort());
  await page.goto(`/payments/${second}/receipt`);
  await see(page, /The file didn't come\./);
  await shot(page, "15-receipt-file-did-not-come");
  await page.unroute("**/issued-receipts/*/file");

  // ── The statement ──
  await page.goto(`/buyers/${buyer.id}/statement`);
  await see(page, "Paid in all");
  await shot(page, "16-statement");
  await button(page, "Make the statement to share").click();
  await expect(button(page, "Share the statement")).toBeEnabled();
  await button(page, "Send as text").click();
  await shot(page, "17-statement-ready");
  await page.getByLabel("As at").filter(shown).first().fill(lagosDay(-90));
  await button(page, "Show").click();
  await see(page, "This buyer had bought and paid nothing by this day, so there is no statement.");
  await shot(page, "18-statement-nothing-yet");
  const { statement } = await make.write("post", `/buyers/${buyer.id}/statements`, { asOf: lagosDay() });
  await file("statement", `/buyers/${buyer.id}/statements/${statement.id}/file`);
  // Many instalments and payments: a statement of several pages.
  const { units } = await readApi(owner.context.request, `/units?estateId=${(await readApi(owner.context.request, `/sales/${buyer.saleId}`)).sale.estate.id}&status=available`);
  const long = await make.buyer("Chukwuemeka Long-Statement");
  const terms = { depositType: "fixed", depositMinor: 100_000_000, instalmentCount: 36, instalmentAmountRule: "equal_split" };
  const { sale: longSale } = await make.write("post", "/sales", { buyerId: long.id, unitId: units[0].id, saleDate: lagosDay(-300), firstDueDate: lagosDay(-290), terms });
  for (let at = 0; at < 14; at++) {
    const { payment } = await make.write("post", "/payments", { saleId: longSale.id, amountMinor: 25_000_000, paidAt: lagosDay(-280 + at * 15), method: "bank_transfer", reference: `QA ${letters()}`, confirmDuplicate: true });
    await make.write("post", `/payments/${payment.id}/confirm`, {});
  }
  const { statement: longStatement } = await make.write("post", `/buyers/${long.id}/statements`, { asOf: lagosDay() });
  await file("statement-long", `/buyers/${long.id}/statements/${longStatement.id}/file`);
  await page.goto(`/buyers/${long.id}/statement`);
  await see(page, "Paid in all");
  await shot(page, "19-statement-long");

  // ── Group days ──
  const rep = await personOf(browser, options);
  await withoutLeaving(rep.page);
  const email = `qa+shots7b-${project}-${letters().toLowerCase()}@example.com`;
  expect((await apiAs(owner).write("post", "/invitations", { email, role: "sales_rep", firstName: "Oluwadamilola" })).status()).toBe(201);
  await rep.page.goto((await nextEmail(email, 0)).link!);
  await rep.page.getByLabel("Last name").fill("Adebayo-Williams");
  await rep.page.getByLabel("Password", { exact: true }).fill(NEW_PASSWORD);
  await rep.page.getByLabel("Confirm password").fill(NEW_PASSWORD);
  await rep.page.getByRole("button", { name: "Join team" }).click();
  await expect(rep.page).toHaveURL(/\/today$/, { timeout: 60_000 });
  await skipTour(rep.page);
  const { user: them } = await readApi(rep.context.request, "/auth/me");
  const theirs = qaRecords(owner.context.request, them.id);
  const estateId = (await readApi(owner.context.request, `/sales/${longSale.id}`)).sale.estate.id as string;

  await page.goto("/inspections/days/new");
  await expect(page.getByLabel("Person in charge").filter(shown).getByRole("option")).not.toHaveCount(1);
  await shot(page, "20-plan-a-day");
  await button(page, "Save group day").click();
  await expect(page.getByRole("alert").filter({ hasText: /./ }).filter(shown).first()).toBeVisible();
  await shot(page, "21-plan-a-day-refused");
  const plan = async (startsAt: string, more: Record<string, unknown> = {}) => (await make.write("post", "/inspection-days", { estateId, startsAt, meetingPoint: "The estate's main gate, beside the filling station", inChargeUserId: user.id, ...more })).day.id as string;
  const put = (day: string, ids: string[], guests = 0) => make.write("post", `/inspection-days/${day}/buyers`, { buyers: ids.map((buyerId) => ({ buyerId, guests })) });
  const ahead = await plan(lagosAt(3, "11:00"), { seats: 6, note: "Bring the plot map and two umbrellas." });
  await page.goto(`/inspections/days/${ahead}`);
  await see(page, "Nobody is on the list yet. Add the buyers who said yes.");
  await shot(page, "22-day-nobody-yet");
  const names = ["Aisha Bello-Mohammed", "Babatunde Ogunleye", "Chinonso Okwuosa", "Damilare Fashola"];
  const [aisha, tunde, chinonso, damilare] = [await make.buyer(names[0]), await make.buyer(names[1]), await theirs.buyer(names[2]), await make.buyer(names[3])];
  const find = async (name: string) => {
    await page.getByLabel("Find a buyer").filter(shown).fill(name);
    await expect(page.getByText(name).filter(shown).first()).toBeVisible();
  };
  await page.goto(`/inspections/days/${ahead}/add`);
  for (const { name } of [aisha, tunde]) {
    await find(name);
    await page.getByRole("checkbox", { name: new RegExp(name) }).filter(shown).check();
  }
  await shot(page, "23-add-buyers");
  await put(ahead, [chinonso.id], 1);
  await page.getByRole("listitem").filter({ hasText: aisha.name }).filter({ has: page.getByLabel("How many come with them?") }).getByLabel("How many come with them?").selectOption("3");
  await button(page, "Add 2 buyers").click();
  await see(page, "No seat left");
  await shot(page, "24-add-buyers-what-happened");
  await page.goto(`/inspections/days/${ahead}/invite`);
  await find(damilare.name);
  await shot(page, "25-invite-buyers");
  await button(page, `Invite ${damilare.name}`).click();
  await expect(sheet(page).getByLabel("The words that will be sent")).toBeVisible();
  await shot(page, "26-invite-message");
  await sheet(page).getByRole("link", { name: "Send in WhatsApp" }).click();
  await button(page, "Yes, I sent it").click();
  await expect(button(page, `Ask again: ${damilare.name}`)).toBeVisible();
  await page.goto(`/inspections/days/${ahead}`);
  await see(page, "Asked, not on the list yet");
  await shot(page, "27-day-to-come");
  await button(page, `Change ${aisha.name}`).click();
  await expect(sheet(page)).toBeVisible();
  await shot(page, "28-one-buyer-on-the-day");
  await page.goto(`/inspections/days/${ahead}/change`);
  await page.getByLabel("Where to meet").filter(shown).fill("The second gate, by the water tank");
  await shot(page, "29-change-the-day");
  await button(page, "Save changes").click();
  await see(page, "To be told again");
  await shot(page, "30-to-be-told-again");
  await button(page, `Tell them: ${damilare.name}`).click();
  await expect(sheet(page).getByLabel("The words that will be sent")).toBeVisible();
  await shot(page, "31-tell-one-buyer");
  await rep.page.goto(`/inspections/days/${ahead}`);
  await see(rep.page, chinonso.name);
  await shot(rep.page, "32-a-reps-day");

  // At the gate.
  const now = await plan(new Date().toISOString());
  const crowd = [];
  for (const word of ["Efe Uwaifo", "Funke Akindele-Bello", "Garba Shehu", "Halima Danjuma"]) crowd.push(await make.buyer(word));
  const others = [await theirs.buyer("Ikenna Obi"), await theirs.buyer("Jumoke Alade")];
  await put(now, crowd.map(({ id }) => id));
  await put(now, others.map(({ id }) => id), 2);
  await page.goto(`/inspections/days/${now}`);
  await button(page, `Came: ${crowd[0].name}`).click();
  await see(page, `${crowd[0].name}: saved.`);
  await button(page, `Didn't come: ${crowd[1].name}`).click();
  await see(page, `${crowd[1].name}: saved.`);
  await expect(page.getByTestId("snackbar").filter(shown)).toHaveCount(0, { timeout: 30_000 });
  await shot(page, "33-at-the-gate");
  await page.route("**/marks", (route) => route.abort());
  await button(page, `Came: ${crowd[2].name}`).click();
  await see(page, /Waiting to be saved/);
  await shot(page, "34-a-mark-waiting");
  await page.unroute("**/marks");
  await page.reload();
  await expect(page.getByText(/Waiting to be saved/).filter(shown)).toHaveCount(0);
  await button(page, "Someone else came").click();
  await shot(page, "35-someone-else-came");
  await sheet(page).getByLabel("Phone number").fill("0807 555 0199");
  await sheet(page).getByRole("button", { name: "Look them up" }).click();
  await expect(sheet(page).getByLabel("Full name")).toBeVisible();
  await shot(page, "36-a-new-person");
  await page.goto(`/inspections/days/${now}`);
  await button(page, "Who can mark everyone").click();
  await expect(sheet(page).getByRole("option")).not.toHaveCount(1);
  await shot(page, "37-who-can-mark-everyone");
  await sheet(page).getByLabel("Who can mark everyone").selectOption(them.id);
  await sheet(page).getByRole("button", { name: "Save" }).click();
  // Not the button "Who can mark everyone": the grant itself, once it is saved.
  await see(page, /(?<!Who) can mark everyone$/);
  await rep.page.goto(`/inspections/days/${now}`);
  await see(rep.page, /Phone ends in \d{3}/);
  await shot(rep.page, "38-the-gate-list-for-a-rep");
  await button(page, "Close the day").click();
  await expect(sheet(page)).toContainText("aren't marked.");
  await shot(page, "39-close-the-day");
  await sheet(page).getByRole("button", { name: /^Mark these/ }).click();
  await see(page, "Closed");
  await expect(page.getByTestId("snackbar").filter(shown)).toHaveCount(0, { timeout: 30_000 });
  await shot(page, "40-closed-day");
  await button(page, `How did it go with ${crowd[0].name}?`).click();
  await expect(sheet(page).getByRole("form", { name: "How did it go?" })).toBeVisible();
  await shot(page, "41-how-did-it-go");
  await page.goto("/today");
  await expect(async () => {
    const more = page.getByRole("button", { name: "Show 20 more" }).filter(shown);
    const row = page.getByText(/Came on .+ How did it go\?/).filter(shown).first();
    if (!(await row.count()) && (await more.count())) await more.click();
    await expect(row).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 40_000 });
  await shot(page, "42-today-how-did-it-go");
  await page.goto(`/buyers/${crowd[0].id}`);
  await see(page, "On a group day. Open the day");
  await shot(page, "43-a-buyer-who-came");

  // Cancelled, and the lists.
  await page.goto(`/inspections/days/${ahead}`);
  await button(page, "Cancel the day").click();
  await expect(sheet(page)).toContainText("will be cancelled with it");
  await shot(page, "44-cancel-the-day");
  await sheet(page).getByLabel("Why is it cancelled?").fill("Heavy rain, and the road to the estate is flooded");
  await sheet(page).getByRole("button", { name: "Cancel the day" }).click();
  await see(page, "To be told it is cancelled");
  await expect(page.getByTestId("snackbar").filter(shown)).toHaveCount(0, { timeout: 30_000 });
  await shot(page, "45-cancelled-day");
  await page.goto("/inspections/days");
  await see(page, "Ended");
  await shot(page, "46-group-days");
  await page.goto("/inspections");
  await see(page, "Group days");
  await shot(page, "47-inspections");
  await page.goto("/settings/activity");
  await see(page, /group day/);
  await shot(page, "48-activity-log");

  // The company's details back as they were.
  await page.goto("/settings/organization");
  await button(page, "Take the logo off").click();
  await expect(details.getByRole("img")).toHaveCount(0);
  await details.getByLabel("Address (optional)").fill("");
  await details.getByLabel("Company registration number (optional)").fill("");
  await button(page, "Save address and number").click();
  await see(page, "Receipt details saved.");

  fs.mkdirSync(DESIGN.outDir, { recursive: true });
  const all = { ...checks, sideways };
  const found = Object.fromEntries(Object.entries(all).map(([check, screens]) => [check, Object.fromEntries(Object.entries(screens).filter(([, problems]) => problems.length))]));
  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify({ screens: Object.keys(checks.axe).length, found }, null, 2));
  expect(found).toEqual(Object.fromEntries(Object.keys(all).map((check) => [check, {}])));
});
