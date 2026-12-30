import crypto from "crypto";
import { APIRequestContext, BrowserContext, expect, Page } from "@playwright/test";
import { OWN_CONNECTION } from "./support";
import { WALKTHROUGH } from "./walkthrough.config";

// Records and small actions for Today (Phase 6), used by the walkthrough and
// the design shots. Everything is a QA record: a QA estate with its own
// plots, QA buyers, QA sales. Seeded buyers, sales and payments are never
// written to.

export const DAY_MS = 86_400_000;
export const letters = () => Array.from(crypto.randomBytes(6), (byte) => String.fromCharCode(97 + (byte % 26))).join("").replace(/^./, (c) => c.toUpperCase());
export const shown = { visible: true };

const writer = (request: APIRequestContext) => async (method: "post" | "patch", route: string, data: unknown) => {
  const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${route}`, { headers: { ...OWN_CONNECTION, Origin: WALKTHROUGH.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), `${method} ${route}: ${res.status()} ${(await res.json().catch(() => ({}))).description ?? ""}`).toBe(true);
  return (await res.json()).data;
};
export const readApi = async (request: APIRequestContext, route: string) => {
  const res = await request.get(`${WALKTHROUGH.apiUrl}/api/v1${route}`, { headers: OWN_CONNECTION });
  expect(res.ok(), `get ${route}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};

// The day in Lagos, `days` from today: "2026-12-26".
export const lagosDay = (days = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date(Date.now() + days * DAY_MS));
// An instant on that day, Lagos time (UTC+1 all year).
export const lagosAt = (days: number, time: string) => new Date(`${lagosDay(days)}T${time}:00+01:00`).toISOString();

export interface QaBuyer {
  id: string;
  name: string;
  e164: string;
  saleId?: string;
}

// Set-up through the API, as the Owner; what is checked goes through the screens.
export const qaRecords = (request: APIRequestContext, assignedUserId?: string) => {
  const write = writer(request);
  let estateId = "";
  const units: string[] = [];
  const buyer = async (word: string, more: Record<string, unknown> = {}): Promise<QaBuyer> => {
    const name = `QA ${word} ${letters()}`;
    const phone = `0809${String(crypto.randomInt(10_000_000)).padStart(7, "0")}`;
    const { buyer: made } = await write("post", "/buyers", { name, phone, source: "whatsapp", confirmSimilar: true, ...(assignedUserId && { assignedUserId }), ...more });
    return { id: made.id, name, e164: made.phoneE164 };
  };
  return {
    write,
    buyer,
    estate: async (label: string, plots: number) => {
      estateId = (await write("post", "/estates", { name: `QA Today ${label}` })).estate.id;
      for (let plot = 1; plot <= plots; plot++) units.push((await write("post", "/units", { estateId, label: `T${plot}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: 1_000_000_000 })).unit.id);
      return estateId;
    },
    due: (days: number, nextAction = "Ring") => ({ nextAction, nextActionAt: lagosAt(days, "09:00") }),
    // Sold 10 days ago, the deposit still unpaid.
    owing: async (word: string, { reminders = true, depositMinor = 50_000_050 } = {}) => {
      const made = await buyer(word);
      const unitId = units.shift();
      expect(unitId, "a free QA plot").toBeTruthy();
      const terms = { depositType: "fixed", depositMinor, instalmentCount: 3, instalmentAmountRule: "equal_split" };
      const { sale } = await write("post", "/sales", { buyerId: made.id, unitId, saleDate: lagosDay(-10), firstDueDate: lagosDay(30), terms });
      await write("patch", `/buyers/${made.id}/switches`, { paymentReminders: reminders });
      return { ...made, saleId: sale.id as string };
    },
    visit: async (word: string, scheduledAt: string) => {
      const made = await buyer(word, { stage: "contacted" });
      await write("post", "/inspections", { buyerId: made.id, estateId, type: "physical", scheduledAt });
      return made;
    },
  };
};

// ── Today's screen ──────────────────────────────────────────────────────────

export const toDo = (page: Page) => page.getByRole("list", { name: "To do today" }).filter(shown);
export const rowOf = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name }).filter({ has: page.locator("button[aria-expanded]") }).filter(shown);
export const sheet = (page: Page) => page.getByRole("dialog").filter(shown);
export const summary = (page: Page) => page.getByText(/· (\d+ to do|nothing to do)$/).filter(shown);
export const messageBox = (page: Page, name: string) => rowOf(page, name).getByLabel("Message", { exact: true });
export const sendLink = (page: Page, name: string) => rowOf(page, name).getByRole("link", { name: "Send in WhatsApp" });

// The AI has answered, or the page has stopped waiting; and the moment in
// which a tap on words that just changed does nothing has passed (15 §10).
export const worded = async (page: Page) => {
  if (!(await page.getByLabel("Message", { exact: true }).filter(shown).count())) return;
  await expect(page.getByText("Improving the wording…").filter(shown)).toHaveCount(0);
  await page.waitForTimeout(700);
};
// Further down than the first 20 rows: "Show 20 more" until they are there.
export const findRow = async (page: Page, name: string) => {
  const more = page.getByRole("button", { name: "Show 20 more" }).filter(shown);
  await expect(rowOf(page, name).or(more).first()).toBeVisible();
  while (!(await rowOf(page, name).count()) && (await more.count())) {
    const before = await toDo(page).getByRole("listitem").count();
    await more.click();
    await expect.poll(() => toDo(page).getByRole("listitem").count()).toBeGreaterThan(before);
  }
};
export const openRow = async (page: Page, name: string) => {
  await findRow(page, name);
  const closed = rowOf(page, name).getByRole("button", { expanded: false }).first();
  await expect(rowOf(page, name)).toBeVisible();
  if (await closed.count()) await closed.click();
  await expect(rowOf(page, name).getByLabel("What to know")).toBeVisible();
  await worded(page);
};
export const openToday = async (page: Page) => {
  await page.goto("/today");
  await expect(summary(page)).toBeVisible();
};

// Every link that would leave for WhatsApp, SMS or the dialler is stopped in
// the browser and noted: no message is sent and no number is rung.
export const holdLinks = (context: BrowserContext) =>
  context.addInitScript(() => {
    document.addEventListener("click", (event) => {
      if (event.isTrusted) sessionStorage.setItem("qa_taps", String(Number(sessionStorage.getItem("qa_taps") ?? 0) + 1));
    }, true);
    document.addEventListener("click", (event) => {
      const link = (event.target as HTMLElement).closest?.("a[href^='https://wa.me/'], a[href^='sms:'], a[href^='tel:']");
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      sessionStorage.setItem("qa_links", JSON.stringify([...JSON.parse(sessionStorage.getItem("qa_links") ?? "[]"), link.getAttribute("href")]));
    });
  });
export const linksHeld = (page: Page): Promise<string[]> => page.evaluate(() => JSON.parse(sessionStorage.getItem("qa_links") ?? "[]"));
export const tapsMade = (page: Page): Promise<number> => page.evaluate(() => Number(sessionStorage.getItem("qa_taps") ?? 0));
