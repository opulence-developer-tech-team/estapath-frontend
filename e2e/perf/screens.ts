import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Page } from "@playwright/test";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { lagosAt, lagosDay, letters, qaRecords, readApi } from "../walkthrough/today";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// The screens whose speed is checked (11 December, Part B), found in the
// seeded company: a paying buyer and their sale, and a published estate page
// (a "QA Perf" estate is published when none is: QA data, removed by the
// walkthrough reset; seeded estates, sales and payments are only read).

export interface PerfScreen {
  screen: string;
  path: string;
  // Whose session opens it: the owner's, unless named.
  email?: string;
}

// Kept with the other limits, which are unit tested.
export { CONTENT_BUDGET_MS, SERVER_FIRST_SCREENS } from "./limits";

const api = (request: APIRequestContext) => ({
  get: async (url: string) => {
    const res = await request.get(`${WALKTHROUGH.apiUrl}/api/v1${url}`);
    expect(res.status(), url).toBe(200);
    return (await res.json()).data;
  },
  write: async (method: "post" | "patch", url: string, data?: unknown) => {
    const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() }, data });
    expect(res.status(), `${method} ${url}: ${(await res.json().catch(() => ({}))).description ?? ""}`).toBeLessThan(300);
    return (await res.json()).data;
  },
});

const PERF_ESTATE = "QA Perf Estate";

const publishedPage = async (request: APIRequestContext) => {
  const call = api(request);
  const { estates } = await call.get("/estates");
  const published = (estates as { name: string; id: string; page: { published: boolean; url?: string } }[]).find((estate) => estate.page.published && estate.page.url);
  if (published) return new URL(published.page.url!).pathname;
  const existing = (estates as { name: string; id: string }[]).find((estate) => estate.name === PERF_ESTATE);
  const estateId = existing?.id ?? (await call.write("post", "/estates", { name: PERF_ESTATE, location: { area: "Lekki", city: "Lagos" } })).estate.id;
  // A draft left by an earlier run is reused.
  const { versions } = await call.get(`/property-info?estateId=${estateId}`);
  const open = (versions as { id: string; status: string }[]).find((version) => version.status === "draft");
  const draft = open?.id ?? (await call.write("post", "/property-info", { estateId })).version.id;
  await call.write("patch", `/property-info/${draft}`, {
    content: {
      prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_500_000_000 }],
      paymentPlans: [],
      titleDocuments: [],
      infrastructure: [{ item: "Roads", status: "done" }],
      inspection: { days: ["saturday"], times: "10am to 2pm", videoAvailable: false },
      approvedOffers: [],
      faqs: [],
      locationDescription: "Five minutes from the expressway.",
    },
  });
  await call.write("patch", `/property-info/${draft}/approve`);
  const { estate } = await call.write("patch", `/estates/${estateId}/page`, { published: true });
  return new URL(estate.page.url).pathname;
};

// Phase 5d: a QA buyer with sample 1 imported and read (the fake AI), for
// the chat review and the imported messages. QA data, removed by the reset.
const chatBuyer = async (request: APIRequestContext) => {
  const call = api(request);
  const { buyer } = await call.write("post", "/buyers", { name: `QA Perf Chat ${crypto.randomBytes(3).toString("hex")}`, phone: `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`, source: "referral", confirmSimilar: true });
  const res = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/chat-imports?buyerId=${buyer.id}&name=${encodeURIComponent("WhatsApp Chat.txt")}`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "text/plain", "Idempotency-Key": crypto.randomUUID() },
    data: fs.readFileSync(path.join(WALKTHROUGH.backendPath, "tests/fixtures/chats/01-iphone-clean.txt")),
  });
  expect(res.status(), "chat upload").toBe(201);
  const { chatImport } = (await res.json()).data;
  const roles = (chatImport.senders as { index: number; label: string }[]).map((sender) => ({ index: sender.index, role: sender.label === "Chidinma Eze" ? "buyer" : "staff" }));
  await call.write("post", `/chat-imports/${chatImport.id}/confirm`, { roles });
  await expect.poll(async () => (await call.get(`/chat-imports/${chatImport.id}`)).chatImport.status, { timeout: 120_000 }).toBe("ready_for_review");
  return { buyerId: buyer.id as string, importId: chatImport.id as string };
};

// Today is a rep's home, so it is timed as one, with a morning's work on it:
// QA buyers are added until the seeded rep has at least this many rows.
const DAILY_ROWS = 10;
const repWithWork = async (page: Page) => {
  const rep = await page.context().browser()!.newContext();
  const res = await rep.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email: SEEDED.rep, password: seedPassword() } });
  expect(res.status(), "sign in as the rep").toBe(200);
  const { user } = await readApi(rep.request, "/auth/me");
  const { total } = await readApi(rep.request, "/daily-list");
  const make = qaRecords(page.context().request, user.id);
  for (let row = total; row < DAILY_ROWS; row++) await make.buyer("Perf", row % 2 ? make.due(-row) : make.due(0));
  await rep.close();
  return SEEDED.rep;
};

// Phase 7b: a QA buyer's receipt, and a group day with this many people on it,
// each of them the Owner's own buyer. The statement is a seeded buyer's: read
// only.
const DAY_PEOPLE = 30;
const papersAndDay = async (request: APIRequestContext) => {
  const { user } = await readApi(request, "/auth/me");
  const make = qaRecords(request, user.id);
  const buyer = await make.buyer("Perf");
  const { payment } = await make.write("post", "/payments", { buyerId: buyer.id, amountMinor: 200_000_000, paidAt: lagosDay(), method: "bank_transfer", reference: `QA ${letters()}` });
  await make.write("post", `/payments/${payment.id}/confirm`, {});
  await make.write("post", `/payments/${payment.id}/issued-receipts`, {});
  const estateId = await make.estate(`perf ${letters()}`, 0);
  const { day } = await make.write("post", "/inspection-days", { estateId, startsAt: lagosAt(3, "11:00"), meetingPoint: "QA estate gate", inChargeUserId: user.id });
  const people = [];
  for (let at = 0; at < DAY_PEOPLE; at++) people.push(await make.buyer("Visitor"));
  await make.write("post", `/inspection-days/${day.id}/buyers`, { buyers: people.map(({ id }) => ({ buyerId: id, guests: 0 })) });
  return { paymentId: payment.id as string, dayId: day.id as string };
};

// The signed-in screens and the public estate page, in the order checked.
export const perfScreens = async (page: Page): Promise<PerfScreen[]> => {
  const call = api(page.context().request);
  const { buyers } = await call.get("/buyers?stage=paying_instalments&limit=20");
  let buyerId: string | undefined;
  let saleId: string | undefined;
  for (const buyer of buyers as { id: string }[]) {
    const { sales } = await call.get(`/sales?buyerId=${buyer.id}`);
    if (sales.length) {
      buyerId = buyer.id;
      saleId = sales[0].id;
      break;
    }
  }
  if (!buyerId || !saleId) throw new Error("No seeded buyer with a sale to time.");
  const rep = await repWithWork(page);
  const { paymentId, dayId } = await papersAndDay(page.context().request);
  return [
    { screen: "Dashboard", path: "/dashboard" },
    { screen: "Buyers list", path: "/buyers" },
    { screen: "A buyer", path: `/buyers/${buyerId}` },
    { screen: "A sale", path: `/sales/${saleId}` },
    { screen: "Payments", path: "/payments" },
    { screen: "Collections", path: "/collections" },
    { screen: "Daily list", path: "/today", email: rep },
    // Phase 7 (16 §12): the content limit holds them; "usable" is reported.
    { screen: "Performance", path: "/performance" },
    { screen: "Performance: Collections", path: "/performance?section=collections" },
    { screen: "Performance: Reps", path: "/performance?section=reps" },
    { screen: "Performance: Sources", path: "/performance?section=sources" },
    { screen: "Performance: AI", path: "/performance?section=ai" },
    { screen: "Behind a figure", path: "/performance/list?metric=outstanding" },
    { screen: "My figures", path: "/performance", email: rep },
    // Phase 7b (17 §C3).
    { screen: "Receipt for the buyer", path: `/payments/${paymentId}/receipt` },
    { screen: "A statement", path: `/buyers/${buyerId}/statement` },
    { screen: "Group days", path: "/inspections/days" },
    { screen: "A group day", path: `/inspections/days/${dayId}` },
    // 5d: measured, not under the 2.5 s budget (they are not built server-first).
    ...(await chatBuyer(page.context().request).then(({ buyerId, importId }) => [
      { screen: "Chat review", path: `/buyers/${buyerId}/chat-import/${importId}` },
      { screen: "Imported messages", path: `/buyers/${buyerId}/messages` },
    ])),
    { screen: "Estate page (public)", path: await publishedPage(page.context().request) },
  ];
};
