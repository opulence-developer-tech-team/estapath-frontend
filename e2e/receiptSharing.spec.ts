import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { greeting, SEEDED, signIn, watchErrors } from "./helpers";

// Phase 7b (17 §A2, §A6): a receipt handed to the phone's share sheet or sent
// as text, "Did you send it?", and telling a buyer who holds one that is no
// longer true. The share sheet is a stand-in: that a file arrives in WhatsApp
// itself is not proved here. Every scenario makes its own QA records.
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const visible = { visible: true };

const signedIn = async (page: Page) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
};

// A QA buyer nobody has (so the Owner's Today speaks of them), who paid
// ₦2,000,000, with the receipt for it.
const withReceipt = async ({ request }: Page) => {
  const name = `QA Share ${crypto.randomBytes(4).toString("hex")}`;
  const phone = `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
  const { buyer } = await write(request, "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  const { payment } = await write(request, "/payments", { buyerId: buyer.id, amountMinor: 200_000_000, paidAt: today(), method: "bank_transfer", reference: "QA TRF 7714" });
  await write(request, `/payments/${payment.id}/confirm`, {});
  const { receipt } = await write(request, `/payments/${payment.id}/issued-receipts`, {});
  return { name, e164: `+234${phone.slice(1)}`, buyerId: buyer.id as string, paymentId: payment.id as string, number: receipt.number as string, receiptId: receipt.id as string };
};

// What the phone does with a file: takes it, or is closed without sending.
const withShareSheet = (page: Page) =>
  page.addInitScript(() => {
    const phone = window as unknown as { shared: { name: string; type: string; size: number }[]; cancels: boolean };
    phone.shared = [];
    phone.cancels = false;
    navigator.canShare = (data) => Boolean(data?.files?.length);
    navigator.share = async (data) => {
      if (phone.cancels) throw new DOMException("Share canceled", "AbortError");
      phone.shared.push(...(data?.files ?? []).map(({ name, type, size }) => ({ name, type, size })));
    };
  });
const shared = (page: Page) => page.evaluate(() => (window as unknown as { shared: { name: string; type: string; size: number }[] }).shared);

// The links to WhatsApp are noted, not followed.
const withoutLeaving = (page: Page) =>
  page.addInitScript(() => {
    const phone = window as unknown as { links: string[] };
    phone.links = [];
    window.addEventListener("click", (event) => {
      const link = (event.target as HTMLElement).closest?.("a[href^='https://wa.me/'], a[href^='sms:']") as HTMLAnchorElement | null;
      if (!link || event.defaultPrevented) return;
      event.preventDefault();
      phone.links.push(link.href);
    });
  });

const sentMessages = async (page: Page, buyerId: string) => ((await read(page.request, `/buyers/${buyerId}/timeline`)).events as { kind: string }[]).filter((event) => event.kind === "conversation_message");
const openReceipt = async (page: Page, paymentId: string) => {
  await page.goto(`/payments/${paymentId}/receipt`);
  return page.getByRole("region", { name: /^Receipt number/ }).filter(visible);
};
const question = (page: Page, name: string) => page.getByRole("dialog", { name: `Did you send it to ${name}?` });

test("share the file: the buyer is named above the button, and only a Yes is recorded", async ({ page }) => {
  const errors = watchErrors(page);
  await withShareSheet(page);
  await signedIn(page);
  const { name, buyerId, paymentId, number } = await withReceipt(page);
  const receipt = await openReceipt(page, paymentId);
  await expect(receipt).toContainText(`For ${name}, +234 809`);
  await expect(receipt).toContainText("Choose this chat.");

  // Closed without choosing a chat: nothing is asked.
  await page.evaluate(() => ((window as unknown as { cancels: boolean }).cancels = true));
  await receipt.getByRole("button", { name: "Share the receipt" }).click();
  await expect(receipt.getByRole("button", { name: "Share the receipt" })).toBeEnabled();
  await expect(question(page, name)).toHaveCount(0);

  await page.evaluate(() => ((window as unknown as { cancels: boolean }).cancels = false));
  await receipt.getByRole("button", { name: "Share the receipt" }).click();
  await expect(question(page, name)).toBeVisible();
  expect(await shared(page)).toMatchObject([{ name: `Payment receipt ${number}.pdf`, type: "application/pdf" }]);
  expect((await shared(page))[0].size).toBeGreaterThan(5_000);
  await expect(question(page, name)).toContainText("Wrong chat? Delete it there for everyone, then choose Not sent.");
  await expect(question(page, name).getByText(/follow-up/i)).toHaveCount(0);
  await question(page, name).getByRole("button", { name: "Not sent" }).click();
  await expect(question(page, name)).toHaveCount(0);
  expect(await sentMessages(page, buyerId)).toEqual([]);

  // The page closed before the answer: asked again on coming back.
  await receipt.getByRole("button", { name: "Share the receipt" }).click();
  await expect(question(page, name)).toBeVisible();
  await page.reload();
  await question(page, name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect(page.getByText("Message logged.")).toBeVisible();
  await expect.poll(async () => (await sentMessages(page, buyerId)).length).toBe(1);

  await page.goto(`/buyers/${buyerId}`);
  await expect(page.getByText(`Shared as a file · Receipt ${number}`).filter(visible)).toBeVisible();
  expect(errors).toEqual([]);
});

test("where a file can't be shared, Download leads; the same receipt goes as text", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
  await withoutLeaving(page);
  await signedIn(page);
  const { name, buyerId, paymentId, number, e164 } = await withReceipt(page);
  const receipt = await openReceipt(page, paymentId);
  await expect(receipt.getByRole("button", { name: `Download receipt ${number}` })).toBeEnabled();
  await expect(receipt.getByRole("button", { name: "Share the receipt" })).toHaveCount(0);
  await expect(receipt).toContainText("This browser can't share a file.");

  await receipt.getByRole("button", { name: "Send as text" }).click();
  const words = receipt.getByLabel("The words that will be sent");
  await expect(words).toContainText(`Payment receipt ${number}.`);
  await expect(words).toContainText("Amount: ₦2,000,000");
  await receipt.getByLabel("Language").selectOption("pcm");
  await expect(words).toContainText("Na the receipt for your payment be this.");
  await receipt.getByRole("link", { name: "Send in WhatsApp" }).click();
  const [link] = await page.evaluate(() => (window as unknown as { links: string[] }).links);
  expect(link.startsWith(`https://wa.me/${e164.slice(1)}?text=`)).toBe(true);
  expect(decodeURIComponent(link.split("?text=")[1])).toBe(await words.innerText());
  await question(page, name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect.poll(async () => (await sentMessages(page, buyerId)).length).toBe(1);
});

test("no longer true: said on the payment, the buyer and Today, until the buyer is told", async ({ page }) => {
  await withShareSheet(page);
  await signedIn(page);
  const { name, buyerId, paymentId, number } = await withReceipt(page);
  const receipt = await openReceipt(page, paymentId);
  await receipt.getByRole("button", { name: "Share the receipt" }).click();
  await question(page, name).getByRole("button", { name: "Yes, I sent it" }).click();
  await expect.poll(async () => (await sentMessages(page, buyerId)).length).toBe(1);

  // Straight after the reversal, on the payment.
  await page.goto(`/payments/${paymentId}/reverse`);
  const reverse = page.getByRole("form", { name: "Reverse the payment" });
  await reverse.getByLabel("Amount to reverse (NGN)").fill("500000");
  await reverse.getByLabel("Why is it being reversed?").fill("QA bank recall");
  await reverse.getByRole("button", { name: "Reverse the payment" }).click();
  await expect(page).toHaveURL(new RegExp(`/payments/${paymentId}$`));
  const warning = page.getByRole("region", { name: "Receipts no longer true" }).filter(visible);
  const holds = `${name} holds receipt ${number}, which is no longer true.`;
  await expect(warning).toContainText(holds);
  await page.goto(`/buyers/${buyerId}`);
  await expect(warning).toContainText(holds);
  await page.goto("/today");
  await expect(warning).toContainText(holds);
  await warning.getByRole("link", { name: `Open receipt ${number} for ${name}` }).click();

  // A new receipt isn't enough until it is shared.
  const tell = page.getByRole("region", { name: "Tell the buyer" }).filter(visible);
  await expect(tell).toContainText(holds);
  await page.getByRole("button", { name: "Make the new receipt" }).filter(visible).click();
  await expect(page.getByRole("region", { name: /^Receipt number/ }).filter(visible)).toContainText("₦1,500,000");
  await expect(tell).toContainText("Share the new receipt below");
  await expect(tell.getByLabel("The words that will be sent")).toContainText(`Payment receipt ${number} is no longer valid. Please contact us.`);

  await tell.getByRole("button", { name: "I've told them" }).click();
  await expect(page.getByText("Saved on the buyer's timeline.")).toBeVisible();
  await expect(tell).toHaveCount(0);
  await page.goto(`/buyers/${buyerId}`);
  await expect(page.getByText(`Told them that receipt ${number} is no longer valid`).filter(visible)).toBeVisible();
  await expect(warning).toHaveCount(0);
});

test("a buyer who asked not to be contacted: nothing leaves without the tick, each time", async ({ page }) => {
  await withShareSheet(page);
  await withoutLeaving(page);
  await signedIn(page);
  const { name, paymentId } = await withReceipt(page);
  // As the server says it for such a buyer; its own refusals are API tests.
  await page.route("**/payments/*/issued-receipts", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const res = await route.fetch();
    const body = await res.json();
    for (const row of body.data.receipts) row.message.optedOut = true;
    await route.fulfill({ response: res, json: body });
  });
  const receipt = await openReceipt(page, paymentId);
  // Coming back to the page reads it again, in the browser.
  await expect(receipt.getByRole("button", { name: "Share the receipt" })).toBeEnabled();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(receipt).toContainText(`${name} asked not to be contacted.`);
  const share = receipt.getByRole("button", { name: "Share the receipt" });
  await expect(share).toBeDisabled();
  await expect(receipt.getByRole("button", { name: /^Download receipt/ })).toBeEnabled();
  await receipt.getByRole("button", { name: "Send as text" }).click();
  await expect(receipt.getByRole("button", { name: "Copy the words" })).toBeDisabled();
  await expect(receipt.getByRole("link", { name: "Send in WhatsApp" })).toHaveAttribute("aria-disabled", "true");

  const opened = page.waitForRequest((request) => request.url().endsWith("/messages/opened"));
  await receipt.getByLabel("The buyer asked me for this").check();
  await share.click();
  expect((await opened).postDataJSON()).toMatchObject({ purpose: "payment_receipt", channel: "shared", buyerAsked: true });
  await question(page, name).getByRole("button", { name: "Not sent" }).click();
  await expect(receipt.getByLabel("The buyer asked me for this")).not.toBeChecked();
  await expect(share).toBeDisabled();
});
