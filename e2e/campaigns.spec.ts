import crypto from "crypto";
import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting } from "./helpers";

// P3-S3: an Owner/Admin adds a campaign, gets a tracked link and its QR
// code; the short link records the click and opens WhatsApp with the
// reference code; a rep adds a buyer from the campaign.

const card = (page: Page, title: string) => page.getByRole("region", { name: title });

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

test("an owner adds a campaign and a link; the short link counts the click and opens WhatsApp with the code", async ({ page, request }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const name = `TikTok December ${Date.now()}`;

  await page.goto("/campaigns");
  await expect(page.getByRole("heading", { level: 1, name: "Campaigns" })).toBeVisible();
  await page.getByRole("link", { name: "Add campaign" }).click();
  await page.getByLabel("Campaign name").fill(name);
  await page.getByLabel("Platform").selectOption({ label: "TikTok" });
  await page.getByLabel("WhatsApp number").fill("0803 100 2000");
  await page.getByLabel("WhatsApp message (optional)").fill("Hi, I'm interested in Palm Grove");
  await expect(page.getByText("Hi, I'm interested in Palm Grove [ref …]")).toBeVisible();
  await page.getByRole("button", { name: "Add campaign" }).click();

  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const code = (await page.getByText(/^TK-\d{2,}$/).filter({ visible: true }).innerText()).trim();
  await expect(card(page, "Summary")).toContainText(`Hi, I'm interested in Palm Grove [ref ${code}]`);

  // A link for a billboard.
  const links = card(page, "Links and QR codes");
  await links.getByLabel("Where it appears").fill("Lekki billboard");
  await links.getByRole("button", { name: "Add link" }).click();
  const row = links.getByRole("list", { name: "Links" }).getByRole("listitem").filter({ hasText: "Lekki billboard" });
  await expect(row).toBeVisible();
  const url = (await row.getByText(/\/l\/[A-Za-z0-9]{7}$/).innerText()).trim();

  // The QR code shows as an image.
  await row.getByRole("button", { name: "QR code" }).click();
  await expect(row.getByRole("img", { name: "QR code for Lekki billboard" })).toBeVisible();

  // Following the short link: recorded, then WhatsApp with the code.
  const res = await request.get(url, { maxRedirects: 0 });
  expect(res.status()).toBe(302);
  const location = new URL(res.headers().location);
  expect(location.host).toBe("wa.me");
  expect(location.searchParams.get("text")).toBe(`Hi, I'm interested in Palm Grove [ref ${code}]`);
  await page.reload();
  await expect(card(page, "Summary")).toContainText("1 link · 1 click · 0 buyers");

  // Off: the link shows "no longer active".
  await card(page, "Links and QR codes").getByRole("button", { name: "Turn off Lekki billboard" }).click();
  await expect(card(page, "Links and QR codes").getByRole("button", { name: "Turn on Lekki billboard" })).toBeVisible();
  const off = await request.get(url, { maxRedirects: 0 });
  expect(off.status()).toBe(410);
  expect(await off.text()).toContain("This link is no longer active.");
});

test("a rep adds a buyer from a campaign; the buyer shows it, and the campaign counts them", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const created = await page.request.post(`${E2E.apiUrl}/api/v1/campaigns`, {
    headers: { "Idempotency-Key": crypto.randomUUID() },
    data: { name: `Flyers ${Date.now()}`, platform: "whatsapp", destinationChannel: "whatsapp", destinationPhone: "08031002000", leadCaptureMethod: "qr_code" },
  });
  expect(created.status()).toBe(201);
  const campaign = (await created.json()).data.campaign as { id: string; name: string; refCode: string };

  const repContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const rep = await repContext.newPage();
  await signedIn(rep, SEEDED.rep);
  // Campaign pages are for the Owner/Admin.
  await rep.goto("/campaigns");
  await expect(rep.getByText("You do not have access to this.")).toBeVisible();

  await rep.goto("/buyers/new");
  const buyerName = `Flyer Buyer ${Date.now()}`;
  await rep.getByLabel("Full name").fill(buyerName);
  await rep.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await rep.getByLabel("Where did they come from?").selectOption({ label: "WhatsApp" });
  await rep.getByText("More details").click();
  await rep.getByLabel("Campaign (optional)").selectOption({ label: `${campaign.name} (${campaign.refCode})` });
  await rep.getByRole("button", { name: "Add buyer" }).click();
  await expect(rep.getByRole("heading", { level: 1, name: buyerName })).toBeVisible();
  await expect(card(rep, "Campaign")).toContainText(`${campaign.name} (${campaign.refCode})`);
  await repContext.close();

  await page.goto(`/campaigns/${campaign.id}`);
  await expect(card(page, "Summary")).toContainText("1 buyer");
});

test("an owner pauses, resumes and ends a campaign", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  const created = await page.request.post(`${E2E.apiUrl}/api/v1/campaigns`, {
    headers: { "Idempotency-Key": crypto.randomUUID() },
    data: { name: `Short run ${Date.now()}`, platform: "x", destinationChannel: "external_link", destinationUrl: "https://example.com/palm", leadCaptureMethod: "tracked_link" },
  });
  const campaign = (await created.json()).data.campaign as { id: string };
  await page.goto(`/campaigns/${campaign.id}`);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("note")).toContainText("isn't active");
  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("note")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "End campaign" }).click();
  await expect(page.getByRole("main").getByText("Ended", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Resume" })).toHaveCount(0);
});

test("a rep pastes the buyer's message: the code fills in the campaign, and a later message links another", async ({ page, browser }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const make = async (name: string, refCode: string) => {
    const res = await page.request.post(`${E2E.apiUrl}/api/v1/campaigns`, {
    headers: { "Idempotency-Key": crypto.randomUUID() },
      data: { name, refCode, platform: "tiktok", destinationChannel: "whatsapp", destinationPhone: "08031002000", leadCaptureMethod: "tracked_link" },
    });
    expect(res.status()).toBe(201);
    return (await res.json()).data.campaign as { id: string; name: string; refCode: string };
  };
  const first = await make(`TikTok ${stamp}`, `TK${stamp}`);
  const second = await make(`Billboard ${stamp}`, `BB${stamp}`);

  const repContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const rep = await repContext.newPage();
  await signedIn(rep, SEEDED.rep);
  await rep.goto("/buyers/new");
  const buyerName = `Pasted ${stamp}`;
  await rep.getByLabel("Full name").fill(buyerName);
  await rep.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await rep.getByLabel("Their first message (optional)").fill(`Hi, I'm interested in Palm Estate [ref ${first.refCode.toLowerCase()}]`);
  await expect(rep.getByText(`Found ${first.refCode}: ${first.name}.`)).toBeVisible();
  await rep.getByLabel("Where did they come from?").selectOption({ label: "TikTok" });
  await rep.getByRole("button", { name: "Add buyer" }).click();
  await expect(rep.getByRole("heading", { level: 1, name: buyerName })).toBeVisible();
  await expect(card(rep, "Campaign")).toContainText(`${first.name} (${first.refCode})`);

  // A later message mentions the billboard.
  const campaignCard = card(rep, "Campaign");
  await campaignCard.getByLabel("Paste a message from the buyer").fill(`Saw your billboard, ref: ${second.refCode}`);
  await campaignCard.getByRole("button", { name: `Link to ${second.name}` }).click();
  const timeline = card(rep, "Timeline");
  await expect(timeline.getByText(`Came from the campaign ${second.name} (${second.refCode})`)).toBeVisible();
  await expect(timeline.getByText("Code found in their message").first()).toBeVisible();
  // The first campaign stays theirs.
  await expect(campaignCard).toContainText(`${first.name} (${first.refCode})`);

  // A message without a code says so.
  await campaignCard.getByLabel("Paste a message from the buyer").fill("Please call me, ref NOTACODE1");
  await expect(campaignCard.getByText("No campaign code found in this message.")).toBeVisible();
  await repContext.close();
});

test("editing a campaign keeps its estate and rep, whether it's saved before or after those lists load", async ({ page }) => {
  test.setTimeout(90_000);
  await signedIn(page, SEEDED.owner);
  const name = `Estate Rep ${Date.now()}`;
  await page.goto("/campaigns/new");
  await page.getByLabel("Campaign name").fill(name);
  await page.getByLabel("Platform").selectOption({ label: "TikTok" });
  await page.getByLabel("WhatsApp number").fill("0803 100 2000");
  await page.getByLabel("Estate (optional)").selectOption({ label: "Palm Grove Estate" });
  await page.getByLabel("New buyers go to (optional)").selectOption({ label: "Tunde Bello" });
  await page.getByRole("button", { name: "Add campaign" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const id = page.url().split("/").pop()!;

  // The team and estates answer late, as on a slow connection.
  let delayMs = 4_000;
  for (const pattern of ["**/api/v1/users", "**/api/v1/estates"]) {
    await page.route(pattern, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      await route.continue().catch(() => undefined);
    });
  }
  // Next keeps earlier pages mounted but hidden: read the visible form.
  const visible = (label: string) => page.getByLabel(label).filter({ visible: true });
  const editAndSave = async (newName: string) => {
    await page.goto(`/campaigns/${id}/edit`);
    await expect(page.getByRole("heading", { level: 1, name: "Edit campaign" })).toBeVisible();
    await visible("Campaign name").fill(newName);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: newName })).toBeVisible();
  };

  // Saved before the lists arrive.
  await editAndSave(`${name} early`);
  // Saved after they arrive: the pickers show the saved estate and rep.
  delayMs = 500;
  await page.goto(`/campaigns/${id}/edit`);
  await expect(visible("New buyers go to (optional)").locator("option:checked")).toHaveText("Tunde Bello");
  await expect(visible("Estate (optional)").locator("option:checked")).toHaveText("Palm Grove Estate");
  await editAndSave(`${name} edited`);

  const saved = await page.request.get(`${E2E.apiUrl}/api/v1/campaigns/${id}`);
  const campaign = (await saved.json()).data.campaign as { estateId?: string; assignedUserId?: string };
  expect(campaign.estateId).toBeTruthy();
  expect(campaign.assignedUserId).toBeTruthy();
});
