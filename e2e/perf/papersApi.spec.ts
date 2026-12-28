import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { lagosAt, lagosDay, letters, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { ApiTimes, timed } from "./apiTimes";
import { PERF } from "./perf.config";

// Doc 17 §C3, the API's own time on the local database, from its request log:
// a receipt's file, the largest statement (60 instalments, 100 payments) and
// its file, and a group day of 200 people read, filled 50 at a time and moved.
// QA records only.
//
//   PERF_LABEL=x npm run perf:pages -- --project=papers-api
const ID = "[a-f0-9]{24}";

test("receipts, the largest statement and a day of 200 people", async ({ playwright }) => {
  const request = await playwright.request.newContext();
  const login = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(login.status()).toBe(200);
  const { user } = await readApi(request, "/auth/me");
  const make = qaRecords(request, user.id);
  const get = async (route: string) => expect((await request.get(`${WALKTHROUGH.apiUrl}/api/v1${route}`)).status(), route).toBe(200);
  const rows: ApiTimes[] = [];

  // The largest statement.
  const estateId = await make.estate(`perf papers ${letters()}`, 0);
  const { unit } = await make.write("post", "/units", { estateId, label: "P1", type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 6_000_000_000 });
  const buyer = await make.buyer("Largest");
  const terms = { depositType: "fixed", depositMinor: 100_000_000, instalmentCount: 60, instalmentAmountRule: "equal_split" };
  const { sale } = await make.write("post", "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: lagosDay(-300), firstDueDate: lagosDay(-290), terms });
  let paymentId = "";
  for (let at = 0; at < 100; at++) {
    const { payment } = await make.write("post", "/payments", { saleId: sale.id, amountMinor: 10_000_000 + at * 100, paidAt: lagosDay(-200 + at), method: "bank_transfer", reference: `QA P ${letters()}`, confirmDuplicate: true });
    await make.write("post", `/payments/${payment.id}/confirm`, {});
    paymentId = payment.id;
  }
  const { receipt } = await make.write("post", `/payments/${paymentId}/issued-receipts`, {});
  rows.push(await timed("A receipt's file", "GET", `/issued-receipts/${ID}/file`, 200, 300, 30, () => get(`/issued-receipts/${receipt.id}/file`)));
  rows.push(await timed("The largest statement", "GET", `/buyers/${ID}/statement`, 200, 300, 30, () => get(`/buyers/${buyer.id}/statement`)));
  const { statement } = await make.write("post", `/buyers/${buyer.id}/statements`, { asOf: lagosDay() });
  rows.push(await timed("The largest statement's file", "GET", `/buyers/${ID}/statements/${ID}/file`, 200, 300, 30, () => get(`/buyers/${buyer.id}/statements/${statement.id}/file`)));

  // Days of 200 people: two of them, so that adding 50 is timed 8 times.
  const people: string[] = [];
  for (let at = 0; at < 400; at += 10) people.push(...(await Promise.all(Array.from({ length: 10 }, () => make.buyer("Crowd")))).map(({ id }) => id));
  const days: { id: string; version: number }[] = [];
  for (const ahead of [5, 40]) days.push((await make.write("post", "/inspection-days", { estateId, startsAt: lagosAt(ahead, "11:00"), meetingPoint: "QA estate gate", inChargeUserId: user.id })).day);
  rows.push(
    await timed("Adding 50 people", "POST", `/inspection-days/${ID}/buyers`, 201, 800, 8, async (index) => {
      const { answers } = await make.write("post", `/inspection-days/${days[Math.floor(index / 4)].id}/buyers`, { buyers: people.slice(index * 50, index * 50 + 50).map((buyerId) => ({ buyerId, guests: 0 })) });
      expect(answers.every((answer: { result: string }) => answer.result === "added")).toBe(true);
    })
  );
  rows.push(await timed("A day of 200 people", "GET", `/inspection-days/${ID}`, 200, 300, 30, () => get(`/inspection-days/${days[0].id}`)));
  rows.push(
    await timed("Moving 200 people", "PATCH", `/inspection-days/${ID}`, 200, 1_500, 20, async (index) => {
      const { day } = await readApi(request, `/inspection-days/${days[0].id}`);
      await make.write("patch", `/inspection-days/${days[0].id}`, { version: day.version, startsAt: lagosAt(5, index % 2 ? "11:00" : "12:00"), meetingPoint: "QA estate gate", inChargeUserId: user.id });
    })
  );

  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-papers-api.json`), JSON.stringify(rows, null, 2));
  for (const row of rows) console.log(`${row.what}: median ${row.medianMs} ms, p95 ${row.p95Ms} ms, slowest ${row.slowestMs} ms of ${row.requests}; at most ${row.budgetMs} ms`);
  expect(rows.filter((row) => row.p95Ms > row.budgetMs)).toEqual([]);
  await request.dispose();
});
