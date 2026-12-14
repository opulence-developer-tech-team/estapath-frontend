import crypto from "crypto";
import path from "path";
import fs from "fs";
import { APIRequestContext, expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { SEEDED, signIn, greeting, openMenu } from "./helpers";

// 10 December, Part 1: estate photos, video links and the public estate
// page, on a phone, against the real API (in-memory database).

const FIXTURES = path.join(__dirname, "fixtures");
const SCRIPT = "<img src=x onerror=alert(1)>";
const api = (route: string) => `${E2E.apiUrl}/api/v1${route}`;

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

// An estate with information ready to approve (no photos yet), made through the API as the signed-in owner.
const estateWithDraft = async (request: APIRequestContext, name: string) => {
  const estate = await request.post(api("/estates"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { name, location: { area: "Lekki", city: "Lagos" } } });
  expect(estate.ok(), await estate.text()).toBeTruthy();
  const estateId = (await estate.json()).data.estate.id as string;
  const draft = await request.post(api("/property-info"), { headers: { "Idempotency-Key": crypto.randomUUID() }, data: { estateId } });
  const draftId = (await draft.json()).data.version.id as string;
  const content = {
    prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_500_000_000, note: "" }],
    titleDocuments: [{ type: "c_of_o", status: "obtained" }],
    inspection: { days: ["saturday"], times: "10am to 2pm", meetingPoint: "Estate gate", videoAvailable: false },
    included: ["Perimeter fence"],
    noExtraFees: true,
  };
  expect((await request.patch(api(`/property-info/${draftId}`), { data: { content } })).ok()).toBeTruthy();
  return { estateId, draftId, content };
};

// A published estate page with one photo, all through the API.
const publishedEstate = async (request: APIRequestContext, name: string) => {
  const { estateId, draftId, content } = await estateWithDraft(request, name);
  const photo = await request.post(api("/estate-photos"), {
    params: { estateId },
    headers: { "Content-Type": "image/jpeg", "Idempotency-Key": crypto.randomUUID() },
    data: fs.readFileSync(path.join(FIXTURES, "estate-site-gps.jpg")),
  });
  expect(photo.ok(), await photo.text()).toBeTruthy();
  const photoId = (await photo.json()).data.photo.id as string;
  await request.patch(api(`/property-info/${draftId}`), { data: { content: { ...content, photos: [{ photoId, kind: "site", caption: "The gate" }] } } });
  expect((await request.patch(api(`/property-info/${draftId}/approve`))).ok()).toBeTruthy();
  const published = await request.patch(api(`/estates/${estateId}/page`), { data: { published: true } });
  expect(published.ok()).toBeTruthy();
  return { estateId, url: (await published.json()).data.estate.page.url as string };
};

test("an owner uploads photos and adds video links, approves, publishes; a buyer's phone shows only the approved page; unpublishing shows not available", async ({ page, browser }) => {
  await signedIn(page, SEEDED.owner);
  // The company's WhatsApp number, for the page's button.
  await openMenu(page, "Company");
  await page.getByLabel("Company WhatsApp number").fill("0803 555 0101");
  await page.getByRole("button", { name: "Save number" }).click();
  await expect(page.getByRole("status").filter({ hasText: "WhatsApp number saved." })).toBeVisible();

  const name = `QA Page e2e ${Date.now()}`;
  const { estateId } = await estateWithDraft(page.request, name);
  await page.goto(`/estates/${estateId}/information`);
  await page.getByRole("button", { name: "Continue editing" }).click();

  // A file that isn't a photo is refused by the API, in words.
  await page.getByLabel("Upload photos").setInputFiles(path.join(FIXTURES, "not-a-photo.jpg"));
  await expect(page.getByText("not-a-photo.jpg: A photo must be a JPEG, PNG or WebP image.")).toBeVisible();
  await page.getByLabel("Upload photos").setInputFiles([path.join(FIXTURES, "estate-site-gps.jpg"), path.join(FIXTURES, "estate-layout-plan.png")]);
  const photos = page.getByRole("group", { name: /^Photo \d$/ });
  await expect(photos).toHaveCount(2);
  await expect(photos.first().getByText("Cover")).toBeVisible();
  await photos.nth(1).getByLabel("Shows").selectOption("layout_plan");
  await photos.first().getByLabel("Caption (optional)").fill(SCRIPT);
  // The layout plan becomes the cover.
  await photos.nth(1).getByRole("button", { name: "Move up" }).click();
  await expect(photos.first().getByLabel("Shows")).toHaveValue("layout_plan");

  await page.getByRole("button", { name: "Add video link" }).click();
  await page.getByLabel("Video link").fill("https://evil.example/watch?v=1");
  await page.getByLabel("Video title").fill("Drone tour");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Video 1: use an https:// link from YouTube, Instagram, TikTok, Facebook or Google Drive.")).toBeVisible();
  await page.getByLabel("Video link").fill("https://youtu.be/qa-tour");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByRole("button", { name: "Review and approve" }).click();
  await page.getByRole("button", { name: "Approve this version" }).click();
  await expect(page.getByText(/Approved version \d/).first()).toBeVisible();

  await page.getByRole("link", { name: "Estate page", exact: true }).click();
  await page.getByRole("button", { name: "Publish page" }).click();
  const url = (await page.getByTestId("estate-page-url").textContent())!.trim();
  expect(url).toMatch(/^http:\/\/localhost:3100\/e\/qa-page-e2e-\d+-[a-z0-9]{5}$/);

  // The buyer: a fresh phone browser, no session.
  const buyer = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const phone = await buyer.newPage();
  phone.on("dialog", () => {
    throw new Error("A caption ran as script");
  });
  const opened = await phone.goto(url);
  expect(opened!.status()).toBe(200);
  await expect(phone.getByRole("heading", { level: 1, name })).toBeVisible();
  // The caption is text, not markup.
  await expect(phone.getByText(SCRIPT)).toBeVisible();
  const cover = phone.locator("main img").first();
  await expect(cover).toHaveJSProperty("complete", true);
  expect(await cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(phone.getByRole("link", { name: /Drone tour/ })).toHaveAttribute("href", "https://youtu.be/qa-tour");
  await expect(phone.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", /\/api\/v1\/public\/estate-pages\/qa-page-e2e-[^/]+\/whatsapp$/);
  // Link previews: title, description and the 1200x630 cover; not for search engines.
  const ogImage = await phone.locator('meta[property="og:image"]').getAttribute("content");
  expect(ogImage).toMatch(/\/photos\/[a-f0-9]{24}\/share$/);
  const preview = await phone.request.get(ogImage!);
  expect(preview.headers()["content-type"]).toBe("image/jpeg");
  await expect(phone.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
  await expect(phone.locator('meta[property="og:title"]')).toHaveAttribute("content", new RegExp(`^${name} \\| `));

  // Unpublished: the same address says it isn't available.
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Unpublish page" }).click();
  await expect(page.getByText("Not published", { exact: true })).toBeVisible();
  // (Next streams pages, so the status is 200; the page carries noindex.)
  await phone.reload();
  await expect(phone.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible();
  await expect(phone.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await expect(phone.getByText(name)).toHaveCount(0);
  await buyer.close();
});

test("a sales rep shares estates in one WhatsApp message but can't publish or upload", async ({ page, browser }) => {
  await signedIn(page, SEEDED.owner);
  const first = await publishedEstate(page.request, `QA Share One ${Date.now()}`);
  const second = await publishedEstate(page.request, `QA Share Two ${Date.now()}`);
  await page.context().clearCookies();

  const repContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // WhatsApp itself is never contacted from a test.
  await repContext.route("https://wa.me/**", (route) => route.fulfill({ status: 200, contentType: "text/plain", body: "WhatsApp" }));
  const rep = await repContext.newPage();
  await signedIn(rep, SEEDED.rep);
  await openMenu(rep, "Estates");
  await rep.getByLabel("Area").selectOption("Lekki");
  await rep.getByRole("checkbox", { name: /^Select QA Share One/ }).check();
  await rep.getByRole("checkbox", { name: /^Select QA Share Two/ }).check();
  const [popup] = await Promise.all([rep.waitForEvent("popup"), rep.getByRole("button", { name: "Share 2 estates" }).click()]);
  await popup.waitForURL(/^https:\/\/wa\.me\//);
  const message = new URL(popup.url()).searchParams.get("text") ?? "";
  expect(message).toContain("Our estates in Lekki:");
  expect(message).toMatch(new RegExp(`${first.url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\?s=[A-Za-z0-9]{10}`));
  expect(message).toContain(`${second.url}?s=`);
  await popup.close();

  // On the estate: the address and Share, but no Publish, and no photo upload.
  await rep.goto(`/estates/${first.estateId}/page`);
  await expect(rep.getByRole("button", { name: "Share estate page" })).toBeVisible();
  await expect(rep.getByRole("button", { name: /Publish page|Unpublish page/ })).toHaveCount(0);
  await expect(rep.getByText("Visits in the last", { exact: false })).toHaveCount(0);
  await rep.goto(`/estates/${first.estateId}/information`);
  await expect(rep.getByText(/Approved version \d/).first()).toBeVisible();
  await expect(rep.getByRole("button", { name: /Edit information|Continue editing/ })).toHaveCount(0);
  await expect(rep.getByLabel("Upload photos")).toHaveCount(0);
  await repContext.close();
});

test("an address that is no estate page shows the branded not-available page", async ({ page }) => {
  await page.goto("/e/no-such-estate-abcde");
  await expect(page.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await expect(page).toHaveTitle(/Estate page not available/);
  // An address that can't be a page at all, the same.
  await page.goto("/e/NOT_A_SLUG");
  await expect(page.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Estapath" })).toBeVisible();
});
