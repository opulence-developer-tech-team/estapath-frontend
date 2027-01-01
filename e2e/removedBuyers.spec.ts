import crypto from "crypto";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, greeting, openMenu, SEEDED, signIn, watchErrors } from "./helpers";

dropReadsAtEnd(test);

// Phase 8.1 (18 Part E): an Owner removes a buyer's personal details for
// good. Every scenario makes its own QA buyer, sale and payments.

const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;
const read = async (request: APIRequestContext, route: string) => (await (await request.get(api(route))).json()).data;
const write = async (request: APIRequestContext, route: string, data: unknown) => {
  const res = await request.post(api(route), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID() }, data });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).data;
};
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
// A page left behind stays mounted, hidden.
const visible = { visible: true };
// A real picture, never the same twice.
const ONE_PIXEL = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a3a3d6f80000000049454e44ae426082",
  "hex"
);

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible({ timeout: 15_000 });
};

const enquirer = async (request: APIRequestContext) => {
  const name = `Qazim Leaver${crypto.randomBytes(3).toString("hex")}`;
  const phone = localPhone();
  const { buyer } = await write(request, "/buyers", { name, phone, source: "referral", confirmSimilar: true });
  return { id: buyer.id as string, name, phone };
};

// One who bought a unit for ₦2,000,000 and paid `paidMinor` of it, with a photo.
const PRICE = 200_000_000;
const buyerWithSale = async (request: APIRequestContext, paidMinor: number) => {
  const buyer = await enquirer(request);
  const estates: { id: string; name: string }[] = (await read(request, "/estates")).estates;
  const { unit } = await write(request, "/units", { estateId: estates.find((estate) => estate.name === "Palm Grove Estate")!.id, label: `QA-R-${crypto.randomBytes(3).toString("hex")}`, type: "plot", size: { value: 500, unit: "sqm" }, priceMinor: PRICE });
  const { sale } = await write(request, "/sales", { buyerId: buyer.id, unitId: unit.id, saleDate: today(), firstDueDate: today(), terms: { depositType: "percent", depositBasisPoints: 10_000, instalmentCount: 0, instalmentAmountRule: "equal_split" } });
  const upload = await request.post(api("/files/receipts?name=slip.png"), { headers: { Origin: E2E.appUrl, "Idempotency-Key": crypto.randomUUID(), "Content-Type": "image/png" }, data: Buffer.concat([ONE_PIXEL, crypto.randomBytes(16)]) });
  const { file } = (await upload.json()).data;
  const { payment } = await write(request, "/payments", { buyerId: buyer.id, saleId: sale.id, amountMinor: paidMinor, paidAt: today(), method: "bank_transfer", senderName: "Sola Payerfield", receiptFileId: file.id });
  await write(request, `/payments/${payment.id}/confirm`, {});
  return { ...buyer, saleId: sale.id as string, paymentId: payment.id as string, unitLabel: unit.label as string };
};
const removePage = async (page: Page, name: string) => {
  await page.getByRole("link", { name: "Remove their personal details" }).filter(visible).click();
  await expect(page.getByRole("heading", { level: 1, name: `Remove ${name}'s personal details?` })).toBeVisible();
};

test("a buyer who only enquired: the name is typed, and they are gone from every place", async ({ page }) => {
  const errors = watchErrors(page);
  await signedIn(page, SEEDED.owner);
  const buyer = await enquirer(page.request);
  await page.goto(`/buyers/${buyer.id}`);
  await removePage(page, buyer.name);
  await expect(page.getByText("for good. We can't bring them back.")).toBeVisible();
  await expect(page.getByText("If you import an old spreadsheet or chat again, their details come back.")).toBeVisible();
  // Nothing is kept of somebody who never paid.
  await expect(page.getByText(/locked until/)).toHaveCount(0);

  const confirm = page.getByRole("button", { name: "Remove their details for good" });
  const typed = page.getByLabel(`Type ${buyer.name} to confirm`);
  await typed.fill("Somebody Else");
  await confirm.click();
  await expect(page.getByRole("alert").filter({ hasText: "That isn't the name on this buyer." })).toBeVisible();
  await typed.fill(buyer.name.toUpperCase());
  await confirm.click();
  await expect(page.getByText("Their personal details were removed.")).toBeVisible();
  await expect(page).toHaveURL(/\/buyers$/);

  await page.getByLabel("Search by name or phone number").filter(visible).fill(buyer.name);
  await expect(page.getByRole("list", { name: "Buyers" }).filter(visible).getByText(buyer.name)).toHaveCount(0);
  await page.goto(`/buyers/${buyer.id}`);
  await expect(page.getByRole("alert").filter({ hasText: "Buyer not found." })).toBeVisible();
  expect(errors.filter((error) => !/404/.test(error))).toEqual([]);
});

test("one who still owes can't be removed: the page says why and where to settle it", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const buyer = await buyerWithSale(page.request, PRICE / 2);
  await page.goto(`/buyers/${buyer.id}/remove-details`);
  const why = page.getByRole("region", { name: "This can't be done yet" });
  await expect(why).toContainText(`They still owe ₦1,000,000 on ${buyer.unitLabel}.`);
  await expect(why).toContainText("Asked not to be contacted");
  await expect(page.getByRole("button", { name: "Remove their details for good" })).toHaveCount(0);
  await why.getByRole("link", { name: "Open the sale" }).click();
  await expect(page).toHaveURL(new RegExp(`/sales/${buyer.saleId}$`));
});

test("one who paid in full: the money stays, the locked record opens with a reason, and a debt that comes back offers nobody to call", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  const buyer = await buyerWithSale(page.request, PRICE);
  await page.goto(`/buyers/${buyer.id}`);
  await removePage(page, buyer.name);
  await expect(page.getByText(/^We keep the name, number and receipt photos locked until .+, because the law may ask you for them\. Then we erase them\.$/)).toBeVisible();
  await page.getByLabel(`Type ${buyer.name} to confirm`).fill(buyer.name);
  await page.getByRole("button", { name: "Remove their details for good" }).click();
  await expect(page.getByText("Their personal details were removed.")).toBeVisible();

  // The sale and the payment are there, without a page to open or a name.
  await page.goto(`/sales/${buyer.saleId}`);
  await expect(page.getByRole("heading", { level: 1 }).filter(visible)).toContainText(buyer.unitLabel);
  await expect(page.locator("header").getByText("Removed buyer").filter(visible)).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Collections" }).filter(visible)).toBeVisible();
  await expect(page.locator("body")).not.toContainText(buyer.name);
  await page.goto(`/payments/${buyer.paymentId}`);
  await expect(page.getByRole("region", { name: "Details" })).toContainText("Removed buyer");
  await expect(page.locator(`a[href="/buyers/${buyer.id}"]`)).toHaveCount(0);

  // The bank takes some back: the debt shows, and nothing offers to call them.
  await write(page.request, `/payments/${buyer.paymentId}/reverse`, { amountMinor: PRICE / 4, reason: "The bank took it back" });
  await page.goto(`/sales/${buyer.saleId}`);
  await expect(page.getByText("so there is nobody to message or call from here.").filter(visible)).toBeVisible();
  await expect(page.locator('a[href^="tel:"], a[href^="https://wa.me"]')).toHaveCount(0);

  // To the locked record, by a reason.
  await page.getByRole("link", { name: "See the removed buyer's record" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Removed buyers" })).toBeVisible();
  const rows = page.getByRole("list", { name: "Details removed" }).getByRole("listitem");
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText(`Bought ${buyer.unitLabel}`);
  await expect(page.locator("body")).not.toContainText(buyer.name);
  await rows.getByRole("button", { name: /^Open the locked record/ }).click();
  const sheet = page.getByRole("dialog", { name: "Locked record" });
  await sheet.getByRole("button", { name: "Open it" }).click();
  await expect(sheet.getByRole("alert")).toContainText("Say why in a few words.");
  await sheet.getByLabel("Why do you need to open it?").fill("The bank took back a payment");
  await sheet.getByRole("button", { name: "Open it" }).click();
  await expect(sheet).toContainText(buyer.name);
  await expect(sheet).toContainText("Sola Payerfield");
  await expect(sheet.getByRole("img", { name: "Photo of a receipt" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(page.locator("body")).not.toContainText(buyer.name);

  // The activity log: who and why, never the name.
  await openMenu(page, "Activity log");
  const log = page.getByRole("list", { name: "Activity log" });
  await expect(log.getByText(/Opened the locked record of a removed buyer.*The bank took back a payment/)).toBeVisible();
  await expect(log.getByText("Removed a buyer's personal details for good").first()).toBeVisible();
  await expect(page.locator("body")).not.toContainText(buyer.name);
});

test("a buyer hidden earlier is listed in Settings, and their details can be removed from there", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const buyer = await enquirer(page.request);
  await page.goto(`/buyers/${buyer.id}`);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Remove buyer" }).click();
  await expect(page).toHaveURL(/\/buyers$/);
  await openMenu(page, "Removed buyers");
  const hidden = page.getByRole("list", { name: "Only hidden" }).getByRole("listitem").filter({ hasText: buyer.name });
  await expect(hidden).toBeVisible();
  await hidden.getByRole("link", { name: `Remove ${buyer.name}'s personal details` }).click();
  await page.getByLabel(`Type ${buyer.name} to confirm`).fill(buyer.name);
  await page.getByRole("button", { name: "Remove their details for good" }).click();
  await expect(page.getByText("Their personal details were removed.")).toBeVisible();
  await page.goto("/settings/removed-buyers");
  await expect(page.getByRole("list", { name: "Details removed" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(buyer.name);
});

test("this phone forgets a removed buyer it still held a message for", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const gone = await enquirer(page.request);
  const stays = await enquirer(page.request);
  const { user } = await read(page.request, "/auth/me");
  const { version } = await read(page.request, `/buyers/${gone.id}/removal`);
  await write(page.request, `/buyers/${gone.id}/removal`, { name: gone.name, version });
  await page.evaluate(
    ({ rows }) => localStorage.setItem("estapath_open_messages", JSON.stringify(rows)),
    { rows: [gone, stays].map(({ id, name }) => ({ key: crypto.randomUUID(), userId: user.id, buyer: { id, name }, openedAt: new Date().toISOString(), purpose: "follow_up", channel: "whatsapp" })) }
  );
  await page.goto("/settings/security");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("estapath_open_messages") ?? "")).not.toContain(gone.name);
  expect(await page.evaluate(() => localStorage.getItem("estapath_open_messages"))).toContain(stays.name);
});

test("a sales rep sees no way to remove a buyer, and no list of removed buyers", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  const buyer = await enquirer(page.request);
  await page.goto(`/buyers/${buyer.id}`);
  await expect(page.getByRole("heading", { level: 1, name: buyer.name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Remove this buyer" })).toHaveCount(0);
  for (const address of [`/buyers/${buyer.id}/remove-details`, "/settings/removed-buyers"]) {
    await page.goto(address);
    await expect(page.getByRole("alert").filter({ hasText: "You do not have access to this." })).toBeVisible();
    await expect(page.getByText(/personal details\?$/)).toHaveCount(0);
  }
  expect((await page.request.get(api(`/buyers/${buyer.id}/removal`))).status()).toBe(403);
});
