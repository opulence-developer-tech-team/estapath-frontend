import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, BrowserContextOptions, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// 10 December: estate photos, video links and the estate page on a phone, a
// tablet and a desktop, with every design check (axe WCAG 2.1 A/AA, "e.g."
// placeholders, clipped figures; on a phone 48 px touch targets and nothing
// under the FAB). All must be 0. The pages are this run's own "Design review
// page …" estate (removed by the walkthrough reset with its photos, shares
// and visits); seeded estates are only looked at.
//
//   DESIGN_SET=estate-page DESIGN_SHOTS=after npx playwright test -c e2e/design/design.config.ts

const FIXTURES = path.join(__dirname, "../fixtures");
const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByText("Loading photo…").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
  // Scroll through the page so lazy photos load for the full-page shot, then
  // every photo must have loaded (a broken photo fails the checks).
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  });
  await page.waitForFunction(() => [...document.images].every((image) => image.complete && image.naturalWidth > 0), undefined, { timeout: 30_000 });
};

// `focus`: the part of the page the phone's first screen should show.
const shot = async (page: Page, project: string, name: string, focus?: string) => {
  await settle(page);
  if (focus) await page.locator(focus).first().evaluate((element) => element.scrollIntoView({ block: "start" }));
  else await page.evaluate(() => window.scrollTo(0, 0));
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  if (project === "phone") {
    await saveShot(await page.screenshot(), file());
    const fixed = '[data-nav-bar], [data-testid="fab"], [data-testid="whatsapp-bar"]';
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "hidden")), fixed);
    await saveShot(await page.screenshot({ fullPage: true }), file("-full"));
    await page.evaluate((selector) => document.querySelectorAll<HTMLElement>(selector).forEach((element) => (element.style.visibility = "")), fixed);
  } else {
    await saveShot(await page.screenshot({ fullPage: true }), file());
  }
  checks.axe[name] = await axeViolations(page);
  checks.placeholders[name] = await fieldPlaceholders(page);
  checks.clipped[name] = await clippedFigures(page);
  if (project === "phone") {
    checks.touchTargets[name] = await smallTargets(page);
    checks.underFab[name] = await textUnderFab(page);
  }
};

const signIn = async (page: Page, email: string) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });
};

const api = (request: APIRequestContext) => {
  const call = async (method: "get" | "post" | "patch", url: string, data?: unknown) => {
    const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }) }, ...(data !== undefined && { data }) });
    expect(res.ok(), `${method.toUpperCase()} ${url}: ${res.status()}`).toBe(true);
    return (await res.json()).data;
  };
  return { get: (url: string) => call("get", url), post: (url: string, data?: unknown) => call("post", url, data ?? {}), patch: (url: string, data?: unknown) => call("patch", url, data ?? {}) };
};

const upload = async (request: APIRequestContext, estateId: string, file: string, type: string) => {
  const res = await request.post(`${WALKTHROUGH.apiUrl}/api/v1/estate-photos?estateId=${estateId}`, {
    headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": type, "Idempotency-Key": crypto.randomUUID() },
    data: fs.readFileSync(path.join(FIXTURES, file)),
  });
  expect(res.ok(), `upload ${file}: ${res.status()}`).toBe(true);
  return (await res.json()).data.photo.id as string;
};

// An estate with approved information, three photos and two video links,
// and a second draft open (for the editor shot).
const designEstate = async (request: APIRequestContext, name: string) => {
  const owner = api(request);
  const { estate } = await owner.post("/estates", { name, location: { region: "Lagos", city: "Lagos", area: "Lekki", address: "Plot 4, Admiralty Way" } });
  const { paymentPlan } = await owner.post("/payment-plans", { estateId: estate.id, name: "12 months", depositType: "percent", depositBasisPoints: 3_000, instalmentCount: 12, instalmentAmountRule: "equal_split" });
  const photos = [
    { photoId: await upload(request, estate.id, "estate-site-gps.jpg", "image/jpeg"), kind: "site", caption: "The gate and perimeter fence" },
    { photoId: await upload(request, estate.id, "estate-layout-plan.png", "image/png"), kind: "layout_plan", caption: "Layout plan, phase 1" },
    { photoId: await upload(request, estate.id, "estate-map.webp", "image/webp"), kind: "estate_map", caption: "" },
  ];
  const content = {
    prices: [
      { unitType: "plot", sizeLabel: "300 sqm", priceMinor: 900_000_000 },
      { unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_500_000_000, note: "Corner pieces cost 10% more" },
    ],
    paymentPlans: [{ paymentPlanId: paymentPlan.id, summary: "30% deposit, then 12 monthly instalments" }],
    titleDocuments: [{ type: "c_of_o", status: "in_progress", note: "Expected by March" }, { type: "registered_survey", status: "obtained" }],
    infrastructure: [{ item: "Perimeter fence and gate", status: "done" }, { item: "Tarred roads", status: "in_progress" }],
    inspection: { days: ["saturday", "sunday"], times: "10am to 3pm", meetingPoint: "Lekki toll gate, second exit", videoAvailable: true },
    approvedOffers: [{ description: "5% off for full payment this month", validUntil: "2027-01-31" }],
    faqs: [{ question: "Is the land dry all year?", answer: "Yes. The estate is sand-filled and has drainage on every street." }],
    locationDescription: "Five minutes past the Lekki toll gate; turn left at the filling station and follow the signs.",
    included: ["Survey plan", "Deed of assignment", "Perimeter fence and gate"],
    extraFees: [{ name: "Development levy", amountMinor: 50_000_000, whenPaid: "before_building", note: "Paid once" }],
    noExtraFees: false,
    photos,
    videos: [
      { url: "https://youtu.be/estate-drone-tour", title: "Drone tour of the estate" },
      { url: "https://www.instagram.com/reel/estate-walk", title: "Walk from the gate" },
    ],
  };
  const { version } = await owner.post("/property-info", { estateId: estate.id });
  await owner.patch(`/property-info/${version.id}`, { content });
  await owner.patch(`/property-info/${version.id}/approve`);
  const { estate: published } = await owner.patch(`/estates/${estate.id}/page`, { published: true });
  return { id: estate.id as string, url: published.page.url as string };
};

test("Estate photos and the estate page", async ({ page, browser }, testInfo) => {
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];
  const options = { ...(testInfo.project.use as BrowserContextOptions), baseURL: WALKTHROUGH.appUrl };

  await signIn(page, SEEDED.owner);
  await api(page.request).patch("/organizations/current/settings", { salesPhone: "0803 555 0101" });
  const name = `Design review page ${project} ${Date.now().toString(36)}`;
  const estate = await designEstate(page.request, name);

  // 1. The buyer's page: a fresh browser, no session (a visit is counted).
  const buyer = await (await browser.newContext(options)).newPage();
  await buyer.goto(estate.url);
  await expect(buyer.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 30_000 });
  await shot(buyer, project, "1-public-estate-page");

  // 2. The same address once unpublished comes at the end (7).

  // 3. The Estate page tab: published, with the visit by source.
  await page.goto(`/estates/${estate.id}/page`);
  await expect(page.getByTestId("estate-page-url").filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("table", { name: /Visits in the last/ }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "2-estate-page-tab");

  // 4. The approved information with photos and video links.
  await page.goto(`/estates/${estate.id}/information`);
  await expect(page.getByRole("region", { name: /^Approved version 1/ }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "3-information-photos-videos");

  // 5. The editor's Photos and Video links sections.
  await page.getByRole("button", { name: "Edit information" }).filter({ visible: true }).first().click();
  const editor = page.getByRole("form", { name: /^Edit draft version/ }).filter({ visible: true });
  await expect(editor.getByRole("group", { name: /^Photo \d+$/ })).toHaveCount(3, { timeout: 30_000 });
  await shot(page, project, "4-editor-photos-videos", "#info-edit-photos");
  await editor.getByRole("button", { name: "Cancel" }).click();

  // 6. The estates list, filtered by area with this estate selected to share.
  await page.goto("/estates");
  const list = page.getByRole("list", { name: "Estates" }).filter({ visible: true });
  await expect(list.locator("li").first()).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Area").filter({ visible: true }).selectOption("Lekki");
  await page.getByRole("checkbox", { name: `Select ${name} to share` }).check();
  await expect(page.getByRole("button", { name: "Share 1 estate" }).filter({ visible: true })).toBeVisible();
  await shot(page, project, "5-estates-select-to-share");

  // 7. Company settings: the WhatsApp number.
  await page.goto("/settings/organization");
  await expect(page.getByLabel("Company WhatsApp number").filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "6-company-whatsapp-number");

  // 8. Unpublished: the buyer's address shows the not-available page.
  await api(page.request).patch(`/estates/${estate.id}/page`, { published: false });
  await buyer.reload();
  await expect(buyer.getByRole("heading", { level: 1, name: "Estate page not available" })).toBeVisible({ timeout: 30_000 });
  await shot(buyer, project, "7-estate-page-not-available");
  await buyer.context().close();

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
