import { expect, Page, test } from "@playwright/test";
import { addEstate, addPlan, addPlots, newCompany, post } from "./company";
import { SEEDED } from "./helpers";

// Part 8.2, slice 8 (doc 19 §F2): how long a new company took to its first
// payment, in the staff console. Times only.

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

const signInAsStaff = async (page: Page, email: string) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
};

const openFirstHour = async (page: Page, company: string) => {
  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill(company);
  await search.getByRole("button", { name: "Search" }).click();
  await page.getByRole("button", { name: `First hour of ${company}` }).click();
  const sheet = page.getByRole("dialog", { name: `First hour of ${company}` });
  await expect(sheet.getByText("Signed up", { exact: true })).toBeVisible();
  return sheet;
};

const moment = (sheet: Awaited<ReturnType<typeof openFirstHour>>, name: string) => sheet.locator("dl > div").filter({ has: sheet.page().getByText(name, { exact: true }) });

test("staff read a new company's first hour: what is done with its time, what isn't as not yet", async ({ page, browser }) => {
  const company = `Timed Homes ${Date.now()}`;
  await newCompany(page, company);
  const estateId = await addEstate(page, "Timed Estate");
  await addPlots(page, estateId, ["A-1", "A-2"]);

  // Support staff too: they only look.
  const staff = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await signInAsStaff(staff, "support@example.com");
  let sheet = await openFirstHour(staff, company);
  await expect(moment(sheet, "First estate")).toContainText("After less than a minute");
  await expect(moment(sheet, "First plot").locator("time")).toHaveCount(1);
  await expect(moment(sheet, "First payment plan")).toContainText("Not yet");
  await expect(moment(sheet, "First payment recorded")).toContainText("Not yet");
  await expect(sheet.getByText("First payments imported")).toHaveCount(0);
  await expect(sheet.getByText(/to the first payment\./)).toHaveCount(0);
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  await addPlan(page, estateId);
  await post(page, "/payments", { amountMinor: 4_500_000_00, method: "bank_transfer", paidAt: today() });
  sheet = await openFirstHour(staff, company);
  await expect(sheet.getByText("Less than a minute from the start to the first payment.")).toBeVisible();
  await expect(moment(sheet, "First payment recorded").locator("time")).toHaveCount(1);
  // Times only: no amount and nobody's name.
  await expect(sheet).not.toContainText(/₦|4,500,000|Ada|Timed Estate/);
  await staff.context().close();
});

test("a company from before it was measured has no first hour to open", async ({ page }) => {
  await signInAsStaff(page, SEEDED.platformAdmin);
  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill("Demo Estates Ltd");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();
  await expect(page.getByRole("button", { name: "AI allowance" })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /First hour/ })).toHaveCount(0);
});
