import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { APIRequestContext, BrowserContextOptions, expect, Page, test } from "@playwright/test";
import { axeViolations, clippedFigures, fieldPlaceholders, smallTargets, textUnderFab } from "./checks";
import { DESIGN } from "./design.config";
import { SEEDED, seedPassword } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { saveShot } from "../shotFile";

// Phase 5a: the Estapath AI screens on a phone, a tablet and a desktop, with
// every design check (axe WCAG 2.1 A/AA, "e.g." placeholders, clipped
// figures; on a phone 48 px touch targets and nothing under the FAB). All
// must be 0. Seeded estates are only looked at; the AI is switched on for
// this run's own "Design review AI …" estate (removed by the walkthrough
// reset). The stack runs the fake AI provider.
//
//   WALKTHROUGH_MODE=production DESIGN_SET=5a DESIGN_SHOTS=after npx playwright test -c e2e/design/design.config.ts

const checks: Record<"axe" | "touchTargets" | "underFab" | "placeholders" | "clipped", Record<string, string[]>> = { axe: {}, touchTargets: {}, underFab: {}, placeholders: {}, clipped: {} };

const settle = async (page: Page) => {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByTestId("skeleton").filter({ visible: true })).toHaveCount(0, { timeout: 30_000 });
};

const shot = async (page: Page, project: string, name: string) => {
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  const file = (suffix = "") => path.join(DESIGN.outDir, project, `${name}${suffix}.webp`);
  if (project === "phone") {
    await saveShot(await page.screenshot(), file());
    const fixed = '[data-nav-bar], [data-testid="fab"]';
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

const signIn = async (page: Page, url: string, email: string) => {
  await page.goto(url);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(seedPassword());
  await page.getByRole("button", { name: "Sign in" }).click();
};

// The API with the signed-in owner's cookies, as the app would call it.
const api = (request: APIRequestContext) => {
  const call = async (method: "get" | "post" | "patch", url: string, data?: unknown) => {
    const res = await request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: { Origin: WALKTHROUGH.appUrl, ...(method !== "get" && { "Idempotency-Key": crypto.randomUUID() }) }, ...(data !== undefined && { data }) });
    expect(res.ok(), `${method.toUpperCase()} ${url}: ${res.status()}`).toBe(true);
    return (await res.json()).data;
  };
  return { get: (url: string) => call("get", url), post: (url: string, data?: unknown) => call("post", url, data ?? {}), patch: (url: string, data?: unknown) => call("patch", url, data ?? {}) };
};

// A complete estate with Estapath AI on and three suggestions waiting.
const designEstate = async (request: APIRequestContext, name: string) => {
  const owner = api(request);
  const { estate } = await owner.post("/estates", { name, location: { region: "Lagos", city: "Epe", area: "Itoikin" } });
  const { paymentPlan } = await owner.post("/payment-plans", { estateId: estate.id, name: "Outright", depositType: "percent", depositBasisPoints: 10_000, instalmentCount: 0, instalmentAmountRule: "equal_split" });
  const { market } = await owner.get("/organizations/current/market");
  const { version } = await owner.post("/property-info", { estateId: estate.id });
  await owner.patch(`/property-info/${version.id}`, {
    content: {
      prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_200_000_000 }],
      paymentPlans: [{ paymentPlanId: paymentPlan.id, summary: "Pay the full price at once" }],
      titleDocuments: [{ type: "excision", status: "obtained" }],
      infrastructure: [{ item: "Perimeter fence", status: "done" }],
      inspection: { days: ["saturday"], times: "10am to 2pm", meetingPoint: "Itoikin market gate", videoAvailable: false },
      approvedOffers: [],
      faqs: (market.buyerQuestions as { key: string; question: string }[]).map((question) => ({ key: question.key, question: question.question, answer: "Confirmed by the office; ask for the documents at inspection." })),
      locationDescription: "Ten minutes from Epe roundabout; turn right at Itoikin market.",
      included: ["Survey plan", "Perimeter fence and gate"],
      extraFees: [{ name: "Development levy", amountMinor: 50_000_000, whenPaid: "before_building", note: "Paid once, before building starts" }],
      noExtraFees: false,
    },
  });
  await owner.patch(`/property-info/${version.id}/approve`);
  await owner.patch(`/ai/estates/${estate.id}`, { enabled: true });
  await owner.post(`/ai/estates/${estate.id}/suggest-questions`);
  return estate.id as string;
};

const estateId = async (request: APIRequestContext, name: string) =>
  ((await api(request).get("/estates")).estates as { id: string; name: string }[]).find((estate) => estate.name === name)!.id;

test("Estapath AI screens", async ({ page, browser }, testInfo) => {
  test.setTimeout(600_000);
  const project = testInfo.project.name;
  fs.mkdirSync(path.join(DESIGN.outDir, project), { recursive: true });
  for (const found of Object.values(checks)) for (const key of Object.keys(found)) delete found[key];

  await signIn(page, "/sign-in", SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /, { timeout: 30_000 });

  // 1. The gate: a seeded estate missing what the AI needs (looked at only).
  const palm = await estateId(page.request, "Palm Grove Estate");
  await page.goto(`/estates/${palm}/ai`);
  await expect(page.getByRole("switch", { name: "Estapath AI for this estate" }).filter({ visible: true })).toBeDisabled({ timeout: 30_000 });
  await shot(page, project, "1-estate-ai-gate");

  // 2. The estates list with each estate's AI badge.
  await page.goto("/estates");
  await expect(page.getByRole("list", { name: "Estates" }).filter({ visible: true }).locator("li").first()).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "2-estates-ai-badges");

  // 3. The switch on, with suggestions to accept, edit or reject.
  const name = `Design review AI ${project} ${Date.now().toString(36)}`;
  const own = await designEstate(page.request, name);
  await page.goto(`/estates/${own}/ai`);
  await expect(page.getByRole("switch", { name: "Estapath AI for this estate" }).filter({ visible: true })).toHaveAttribute("aria-checked", "true", { timeout: 30_000 });
  const pending = page.getByRole("list", { name: "Suggestions to decide" }).filter({ visible: true });
  await expect(pending.getByRole("listitem")).toHaveCount(3, { timeout: 30_000 });
  await shot(page, project, "3-ai-switch-and-suggestions");

  // 4. A suggestion being edited before it is accepted.
  await pending.getByRole("listitem").first().getByRole("button", { name: "Edit" }).click();
  await expect(pending.getByLabel("Question")).toBeVisible();
  await shot(page, project, "4-suggestion-edit");
  await pending.getByRole("button", { name: "Cancel" }).click();

  // 5. The property-information editor opened from a missing item's link,
  //    at the new sections (on this run's own estate).
  await page.goto(`/estates/${own}/information?edit=included`);
  await expect(page.getByRole("form", { name: /^Edit draft version/ }).filter({ visible: true })).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "5-info-included-and-fees");

  // 6. AI usage (Owner/Admin).
  await page.goto("/settings/ai-usage");
  await expect(page.getByRole("meter", { name: "Share of this month's allowance used" })).toBeVisible({ timeout: 30_000 });
  await shot(page, project, "6-ai-usage");

  // 7–8. Platform admin: the cap on Health, the allowance per organisation.
  const options = { ...(testInfo.project.use as BrowserContextOptions), baseURL: WALKTHROUGH.appUrl };
  const admin = await (await browser.newContext(options)).newPage();
  await signIn(admin, "/platform-admin/login", SEEDED.platformAdmin);
  // Newest first, a page at a time: find the seeded companies by name.
  const search = admin.getByRole("search");
  await search.getByLabel("Search by company name").fill("Ltd");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(admin.getByText(SEEDED.secondOrg).filter({ visible: true }).first()).toBeVisible({ timeout: 30_000 });
  await shot(admin, project, "7-platform-organisations-ai");
  await admin.goto("/platform-admin/health");
  await expect(admin.getByRole("meter", { name: "Share of this month's platform cap used" })).toBeVisible({ timeout: 30_000 });
  await shot(admin, project, "8-platform-health-ai");

  for (const [kind, found] of Object.entries(checks)) {
    if ((kind === "touchTargets" || kind === "underFab") && project !== "phone") continue;
    fs.writeFileSync(path.join(DESIGN.outDir, project, `${kind}.json`), `${JSON.stringify(found, null, 2)}\n`);
  }
  const failures = Object.entries(checks).flatMap(([kind, found]) => Object.entries(found).filter(([, list]) => list.length).map(([shotName, list]) => `${kind} ${shotName}: ${list.join("; ")}`));
  expect(failures, failures.join("\n")).toEqual([]);
});
