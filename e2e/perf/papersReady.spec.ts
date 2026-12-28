import fs from "node:fs";
import path from "node:path";
import { expect, Page, test } from "@playwright/test";
import { SEEDED, seedPassword, throttle } from "../walkthrough/support";
import { lagosDay, letters, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { largestBuyer } from "./largestBuyer";
import { PERF } from "./perf.config";

// Doc 17 §C3: on the phone profile (slow 3G), how long until the file can be
// shared: from the Share part showing, and from the tap that makes the paper.
// QA records only.
//
//   PERF_LABEL=x npm run perf:pages -- --project=phone-papers
const TIMES = 3;
const READY_LIMIT_MS = { receipt: 3_000, statement: 4_000 };

interface Ready {
  what: string;
  fromTapMs: number;
  fromSharePartMs: number;
  limitMs: number;
}

const make = async (page: Page, what: string, url: string, tap: string, limitMs: number): Promise<Ready> => {
  await page.goto(url);
  const button = page.getByRole("button", { name: tap }).filter({ visible: true }).first();
  await expect(button).toBeEnabled();
  await page.waitForLoadState("networkidle");
  const from = Date.now();
  await button.click();
  await page.getByRole("button", { name: "Send as text" }).filter({ visible: true }).first().waitFor();
  const shown = Date.now();
  await page.locator("button:enabled").filter({ hasText: /^Download$/ }).filter({ visible: true }).first().waitFor();
  return { what, fromTapMs: Date.now() - from, fromSharePartMs: Date.now() - shown, limitMs };
};

test("the file is ready to share in time on slow 3G", async ({ page }, testInfo) => {
  const { request } = page.context();
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);
  const { user } = await readApi(request, "/auth/me");
  const records = qaRecords(request, user.id);
  const largest = await largestBuyer(records);
  const person = await records.buyer("Ready");
  const payments: string[] = [];
  for (let at = 0; at < TIMES; at++) {
    const { payment } = await records.write("post", "/payments", { buyerId: person.id, amountMinor: 50_000_000 + at * 100, paidAt: lagosDay(), method: "bank_transfer", reference: `QA ${letters()}`, confirmDuplicate: true });
    await records.write("post", `/payments/${payment.id}/confirm`, {});
    payments.push(payment.id);
  }

  await throttle(page, testInfo);
  const rows: Ready[] = [];
  for (const id of payments) rows.push(await make(page, "Receipt", `/payments/${id}/receipt`, "Make the receipt", READY_LIMIT_MS.receipt));
  for (let at = 0; at < TIMES; at++) rows.push(await make(page, "The largest statement", `/buyers/${largest.buyer.id}/statement`, "Make the statement to share", READY_LIMIT_MS.statement));

  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-papers-ready.json`), JSON.stringify(rows, null, 2));
  for (const row of rows) console.log(`${row.what}: ready ${row.fromSharePartMs} ms after the Share part, ${row.fromTapMs} ms after the tap; at most ${row.limitMs} ms`);
  expect(rows.filter((row) => row.fromSharePartMs > row.limitMs)).toEqual([]);
});
