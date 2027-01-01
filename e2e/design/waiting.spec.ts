import { expect, Page, test } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { DESIGN } from "./design.config";
import { noChecks, shotOf } from "./shot";
import { dropReadsAtEnd } from "../helpers";
import { apiAs, newPerson } from "../walkthrough/support";
import { addBuyer, heading1, ID, NAIRA, OWNER, readFigures, recordPayment, recordSale, region, signInAs } from "../walkthrough/office";
import { lagosDay, letters, readApi } from "../walkthrough/today";

dropReadsAtEnd(test);

// Home and Collections while money paid in an earlier month still waits to be
// verified (the Collections fix of 1 January 2027, be1324b): both show it, the
// same to the kobo, and no figure is cut off. QA records only.
//
//   DESIGN_SET=8.1/waiting DESIGN_SHOTS=after npm run design:shots -- --project=phone

const checks = noChecks();
const take = shotOf(checks);
// Long, and with kobo, so a figure that doesn't fit would show.
const AMOUNT = 123_456_789.5;
const PRICE = 250_000_000;
// As the app writes money: kobo only when there are some, and then both digits.
const naira = (amount: number) => `₦${amount.toLocaleString("en-NG", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2 })}`;

// A day in the month before this one, in Lagos.
const lastMonth = (day: number) => {
  const [year, month] = lagosDay().split("-").map(Number);
  return new Date(Date.UTC(year, month - 2, day)).toISOString().slice(0, 10);
};
const waiting = async (page: Page) => (await readApi(page.context().request, "/collections")).totals.pendingMinor as number;
// Every element that holds the amount: inside the screen, and its words inside it.
const cutOff = (page: Page, text: string) =>
  page.evaluate((words) => {
    const holders = Array.from(document.querySelectorAll<HTMLElement>("body *")).filter((element) => element.getClientRects().length && Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && /[₦]\s?\d/.test(node.textContent ?? "")));
    if (!holders.some((element) => element.textContent?.includes(words))) return [`${words} is not on the page`];
    return holders
      .filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return Array.from(range.getClientRects()).some((box) => box.left < 0 || box.right > document.documentElement.clientWidth + 0.5);
      })
      .map((element) => element.textContent!.trim().slice(0, 80));
  }, text);

test("Older money still waiting, on Home and Collections", async ({ browser }, testInfo) => {
  test.setTimeout(10 * 60_000);
  const project = testInfo.project.name;
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  await signInAs(owner, OWNER);
  const before = await waiting(page);

  const api = apiAs(owner);
  const made = async (address: string, data: unknown) => {
    const res = await api.write("post", address, data);
    expect(res.status(), address).toBe(201);
    return (await res.json()).data;
  };
  const estate = `QA Waiting ${project} ${ID}`;
  const estateId = (await made("/estates", { name: estate, location: { region: "Lagos", city: "Epe" }, description: "Money that waits." })).estate.id;
  await made("/units", { estateId, label: "W-1", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: PRICE * NAIRA });
  await made("/payment-plans", { estateId, name: "QA 4 months", depositType: "fixed", depositMinor: 50_000_000 * NAIRA, instalmentCount: 4, instalmentAmountRule: "equal_split", frequency: "monthly" });
  await addBuyer(page, `QA Waiting ${letters()}`);
  const salePath = await recordSale(page, estate, "W-1", PRICE, lastMonth(1));
  await recordPayment(page, salePath, AMOUNT, lastMonth(15));

  const now = await waiting(page);
  expect(now - before, "the December payment is counted").toBe(Math.round(AMOUNT * NAIRA));
  const words = `${naira(now / NAIRA)} waiting to be verified`;
  const problems: string[] = [];
  for (const [name, address, title] of [["home", "/dashboard", /^Good (morning|afternoon|evening), /], ["collections", "/collections", "Collections"]] as const) {
    await page.goto(address);
    await expect(heading1(page, title)).toBeVisible();
    await expect(page.getByText(words).filter({ visible: true }).first()).toBeVisible();
    await take(page, project, name);
    problems.push(...(await cutOff(page, words)).map((text) => `${name}: ${text}`));
    if (await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)) problems.push(`${name}: the page scrolls sideways`);
  }
  await expect(region(page, "Collections figures")).toContainText(words);
  // Performance says the same.
  expect((await readFigures(page)).waiting_to_be_verified).toBe(now / NAIRA);
  console.log(`waiting before ${naira(before / NAIRA)}, now ${words}`);

  fs.writeFileSync(path.join(DESIGN.outDir, `checks-${project}.json`), JSON.stringify(checks, null, 2));
  for (const [check, screens] of Object.entries(checks)) for (const [name, found] of Object.entries(screens)) problems.push(...found.map((text) => `${check} on ${name}: ${text}`));
  expect(problems).toEqual([]);
  await owner.context.close();
});
