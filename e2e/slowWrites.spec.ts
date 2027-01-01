import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { dropReadsAtEnd, SEEDED, greeting, latestEmail, openMainAction, signIn, uniqueEmail } from "./helpers";
import { arrived } from "./streamedPage";

dropReadsAtEnd(test);

// A1 (14 December 2026): the server saves, but its answer reaches the phone
// after the browser stopped waiting (15 s; 30 s for money). The person sees
// "This may have been saved", the page reads the record again, and tapping
// the button again never saves a second copy.

const NORMAL_LIMIT_MS = 15_000;
const MONEY_LIMIT_MS = 30_000;
const PASSWORD = "Str0ng!Passw0rd";
const card = (page: Page, title: string) => page.getByRole("region", { name: title });
const localPhone = () => `0807${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;

// The first matching write reaches the server (and is saved), but its answer
// is held back past the browser's limit. Later ones go straight through.
const holdFirstAnswer = async (page: Page, url: string | RegExp, method: string, limitMs: number) => {
  let held = false;
  await page.route(url, async (route) => {
    if (route.request().method() !== method || held) return route.fallback();
    held = true;
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, limitMs + 1_500));
    // The browser has given up by now; the answer goes nowhere.
    await route.fulfill({ response }).catch(() => undefined);
  });
};

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const addBuyer = async (page: Page, name: string, phone: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
};

const buyersWithPhone = async (page: Page, phone: string) => {
  const res = await page.request.get(`${E2E.apiUrl}/api/v1/buyers`, { params: { search: phone } });
  expect(res.ok()).toBeTruthy();
  return ((await res.json()).data.buyers as { id: string }[]).length;
};

test("a buyer saved after the browser gave up is found, and Add buyer again opens it", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.rep);
  const name = `QA Slow Buyer ${Date.now()}`;
  const phone = localPhone();
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/buyers`, "POST", NORMAL_LIMIT_MS);

  await addBuyer(page, name, phone);
  await expect(page.getByText("This may have been saved. Check below.")).toBeVisible({ timeout: NORMAL_LIMIT_MS + 10_000 });
  await expect(page.getByText("Found: this buyer was saved.")).toBeVisible();
  await expect(page.getByRole("link", { name: `Open ${name}` })).toBeVisible();

  // Tapping again: the same key, so the saved buyer opens (no "number already used").
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  expect(await buyersWithPhone(page, phone)).toBe(1);
});

test("a note saved after the browser gave up shows once, even after Add note again", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.rep);
  await addBuyer(page, `QA Slow Note ${Date.now()}`, localPhone());
  await expect(page).toHaveURL(/\/buyers\/[a-f0-9]{24}$/);
  const buyerId = new URL(page.url()).pathname.split("/").pop();
  const timeline = card(page, "Timeline");
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/buyers/${buyerId}/notes`, "POST", NORMAL_LIMIT_MS);

  const text = `Wants the corner plot ${Date.now()}`;
  await timeline.getByRole("group", { name: "Add to the timeline" }).getByRole("button", { name: "Note" }).click();
  await timeline.getByLabel("Note", { exact: true }).fill(text);
  await timeline.getByRole("button", { name: "Add note" }).click();
  await expect(timeline.getByText("This may have been saved. Check below.")).toBeVisible({ timeout: NORMAL_LIMIT_MS + 10_000 });
  const notes = timeline.getByRole("listitem").filter({ hasText: text });
  await expect(notes).toHaveCount(1);

  // The note is back in the box; adding it again keeps one.
  await timeline.getByRole("button", { name: "Add note" }).click();
  await expect(timeline.getByText("This may have been saved. Check below.")).toBeHidden();
  await page.reload();
  await expect(card(page, "Timeline").getByRole("listitem").filter({ hasText: text })).toHaveCount(1);
});

test("a payment saved after the browser gave up is listed below, survives a reload, and is recorded once", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const reference = `QA slow ${Date.now()}`;
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/payments`, "POST", MONEY_LIMIT_MS);

  const fill = async () => {
    const form = page.getByRole("form", { name: "Record a payment" });
    await form.getByLabel("Amount (NGN)").fill("175000");
    await form.getByLabel("How it was paid").selectOption({ label: "Cash" });
    await form.getByLabel("Reference (optional)").fill(reference);
    return form;
  };
  await page.goto("/payments");
  await page.getByRole("link", { name: "Record a payment" }).click();
  let form = await fill();
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(form.getByText("This may have been saved. Check below.")).toBeVisible({ timeout: MONEY_LIMIT_MS + 10_000 });
  await expect(form.getByText("Recorded with this amount and date")).toBeVisible();
  await expect(form.getByRole("link", { name: "Open" }).first()).toBeVisible();

  // Reloaded and filled in the same way: the key was kept, so the saved
  // payment opens (no second payment, no "may already be recorded").
  await page.reload();
  form = await fill();
  await form.getByRole("button", { name: "Save the payment" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  await expect(page.getByText("This payment may already be recorded")).toHaveCount(0);

  const res = await page.request.get(`${E2E.apiUrl}/api/v1/payments`, { params: { list: "unmatched" } });
  expect(res.ok()).toBeTruthy();
  const payments = (await res.json()).data.payments as { reference?: string }[];
  expect(payments.filter((payment) => payment.reference === reference)).toHaveLength(1);
});

test("the same payment for the same buyer entered again later asks first, and can still be recorded", async ({ page }) => {
  test.setTimeout(150_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Twice Buyer ${Date.now()}`;
  await addBuyer(page, name, localPhone());
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const buyerPath = new URL(page.url()).pathname;
  const reference = `QA twice ${Date.now()}`;
  const record = async () => {
    await page.goto(`/payments/new?buyerId=${buyerPath.split("/").pop()}`);
    const form = page.getByRole("form", { name: "Record a payment" });
    await form.getByLabel("Amount (NGN)").fill("90000");
    await form.getByLabel("How it was paid").selectOption({ label: "Cash" });
    await form.getByLabel("Reference (optional)").fill(reference);
    await form.getByRole("button", { name: "Save the payment" }).click();
    return form;
  };
  await record();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  const first = new URL(page.url()).pathname;

  // A new form (a new key): the server asks first.
  const form = await record();
  await expect(form.getByText("This payment may already be recorded")).toBeVisible();
  await expect(form.getByRole("link", { name: "Open the earlier payment" })).toHaveAttribute("href", first);
  await form.getByRole("button", { name: "Record it anyway" }).click();
  await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
  expect(new URL(page.url()).pathname).not.toBe(first);
});

test("sign-up and verification that answered late: tapping again carries on, with one account", async ({ page, request }) => {
  test.setTimeout(120_000);
  const email = uniqueEmail("slow");
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/auth/sign-up`, "POST", NORMAL_LIMIT_MS);
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/auth/verify-email`, "POST", NORMAL_LIMIT_MS);

  await page.goto("/sign-up");
  await arrived(page.getByLabel("Company name"));
  await page.getByLabel("Company name").fill("Slow Line Homes");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name").fill("Obi");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Confirm password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  const late = "No answer in time. It may have gone through: tap the same button again. It will not be done twice.";
  await expect(page.getByText(late)).toBeVisible({ timeout: NORMAL_LIMIT_MS + 10_000 });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);

  const { code } = await latestEmail(request, email);
  await page.getByLabel("Code").fill(code!);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByText(late)).toBeVisible({ timeout: NORMAL_LIMIT_MS + 10_000 });
  await page.getByRole("button", { name: "Verify email" }).click();
  // Part 8.2: a new company starts in setup.
  await page.getByRole("link", { name: "Look around first" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: greeting("Ada") })).toBeVisible();
});

test("a sale saved after the browser gave up is found below, and Save again opens it", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Slow Sale ${Date.now()}`;
  await addBuyer(page, name, localPhone());
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await holdFirstAnswer(page, `${E2E.apiUrl}/api/v1/sales`, "POST", MONEY_LIMIT_MS);

  await openMainAction(page, "Record a sale");
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unit = form.getByLabel("Unit", { exact: true });
  await expect(unit.locator("option")).not.toHaveCount(1);
  await unit.selectOption({ index: 1 });
  await form.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(form.getByText("This may have been saved. Check below.")).toBeVisible({ timeout: MONEY_LIMIT_MS + 10_000 });
  await expect(form.getByText(/A sale of .+ to this buyer is recorded\./)).toBeVisible();

  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
});
