import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, expect, Page } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// The screens whose speed is checked (11 December, Part B), found in the
// seeded company: a paying buyer and their sale, and a published estate page
// (a "QA Perf" estate is published when none is: QA data, removed by the
// walkthrough reset; seeded estates, sales and payments are only read).

export interface PerfScreen {
  screen: string;
  path: string;
}

// Doc 10 §8: the screens whose content the web server renders with the
// HTML. Each must show its content within the budget on a first visit with a
// fresh session (RUNBOOK §14); pageSpeed.spec fails the run otherwise.
export const CONTENT_BUDGET_MS = 2_500;
export const SERVER_FIRST_SCREENS: string[] = ["Dashboard", "Collections", "Buyers list", "Payments", "A sale", "A buyer"];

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
  return [
    { screen: "Dashboard", path: "/dashboard" },
    { screen: "Buyers list", path: "/buyers" },
    { screen: "A buyer", path: `/buyers/${buyerId}` },
    { screen: "A sale", path: `/sales/${saleId}` },
    { screen: "Payments", path: "/payments" },
    { screen: "Collections", path: "/collections" },
    // 5d: measured, not under the 2.5 s budget (they are not built server-first).
    ...(await chatBuyer(page.context().request).then(({ buyerId, importId }) => [
      { screen: "Chat review", path: `/buyers/${buyerId}/chat-import/${importId}` },
      { screen: "Imported messages", path: `/buyers/${buyerId}/messages` },
    ])),
    { screen: "Estate page (public)", path: await publishedPage(page.context().request) },
  ];
};
