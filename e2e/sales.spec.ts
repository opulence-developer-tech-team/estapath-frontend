import { expect, Page, test } from "@playwright/test";
import { SEEDED, signIn, greeting, openMainAction } from "./helpers";
import { clickSignOut } from "./signOut";

// P4-S2: an Owner/Admin records a sale from the buyer's page on a phone:
// unit, payment plan, dates, the schedule shown before saving. The buyer
// becomes Purchased; the sale page shows the schedule and where it stands.
// Then the plan is changed and the sale cancelled, each with a reason. A
// sales rep is never offered any of it.

const card = (page: Page, title: string) => page.getByRole("region", { name: title });
const localPhone = () => `0809${String(Math.floor(Math.random() * 10_000_000)).padStart(7, "0")}`;

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(localPhone());
  await page.getByLabel("Where did they come from?").selectOption({ label: "Referral" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

test("an Owner/Admin records a sale on a phone, changes its plan and cancels it", async ({ page }) => {
  test.setTimeout(180_000);
  await signedIn(page, SEEDED.owner);
  const name = `QA Sale Buyer ${Date.now()}`;
  await addBuyer(page, name);
  const buyerUrl = page.url();

  // Record a sale is the page's main action, offered once (UI-M: the FAB on a
  // phone, the header button from 640 px), never again in the Stage card; the
  // stage badge shows once, in the header.
  const stage = card(page, "Stage");
  await expect(card(page, "Sales")).toContainText("No sale yet.");
  await expect(page.getByRole("link", { name: "Record a sale", exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(stage.getByRole("link", { name: "Record a sale" })).toHaveCount(0);
  await expect(stage.getByText("Enquiry", { exact: true })).toHaveCount(0);
  await openMainAction(page, "Record a sale");

  // Estate, unit (list price filled in), the 12-month plan, the dates.
  await expect(page.getByRole("heading", { level: 1, name: "Record a sale" })).toBeVisible();
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  const unitSelect = form.getByLabel("Unit", { exact: true });
  await expect(unitSelect.locator("option")).not.toHaveCount(1);
  // A ₦15,000,000 plot: the schedule below is worked out from that price,
  // and other tests (receipts) may already have sold the first plot listed.
  const fifteen = unitSelect.locator("option").filter({ hasText: "₦15,000,000" }).first();
  await unitSelect.selectOption({ value: (await fifteen.getAttribute("value"))! });
  const unitLabel = ((await unitSelect.locator("option:checked").textContent()) ?? "").split(" · ")[0];
  await expect(form.getByLabel("Agreed price (NGN)")).toHaveValue("15000000");
  await form.getByLabel("How they pay").selectOption({ label: "Plan: 12 months" });

  // The schedule before saving: 30% deposit, then 12 × ₦875,000.
  await form.getByRole("button", { name: "Show the schedule" }).click();
  const preview = form.getByRole("region", { name: "The schedule" });
  await expect(preview.getByRole("listitem")).toHaveCount(14);
  await expect(preview.getByRole("listitem").first()).toContainText("Deposit");
  await expect(preview.getByRole("listitem").first()).toContainText("₦4,500,000");
  await expect(preview.getByRole("listitem").nth(1)).toContainText("Instalment 1");
  await expect(preview.getByRole("listitem").nth(1)).toContainText("₦875,000");
  await expect(preview.getByRole("listitem").last()).toContainText("Total");
  await expect(preview.getByRole("listitem").last()).toContainText("₦15,000,000");
  await form.getByRole("button", { name: "Save the sale" }).click();

  // The sale page.
  await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
  await expect(page.getByRole("heading", { level: 1, name: `Unit ${unitLabel}` })).toBeVisible();
  await expect(page.locator("header").getByText("On track", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Terms: 12 months")).toBeVisible();
  const schedule = card(page, "Schedule");
  await expect(schedule.getByRole("listitem")).toHaveCount(13);
  await expect(schedule.getByText("To come", { exact: true })).toHaveCount(13);
  const salePath = new URL(page.url()).pathname;

  // The buyer is Purchased; the stage follows the sale.
  await page.goto(buyerUrl);
  await expect(page.locator("header").getByText("Purchased", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(stage).toContainText("Purchased. It follows their sales and payments");
  await expect(stage.getByLabel("Move to")).toHaveCount(0);
  const sales = card(page, "Sales");
  await expect(sales.getByRole("link", { name: new RegExp(`Unit ${unitLabel}`) })).toContainText("Balance: ₦15,000,000");
  await expect(card(page, "Timeline").getByText(`Sale recorded: unit ${unitLabel} for ₦15,000,000`)).toBeVisible();

  // Change the plan: custom terms, ₦3,000,000 down and six instalments.
  await page.goto(salePath);
  await page.getByRole("link", { name: "Change the plan" }).click();
  const change = page.getByRole("form", { name: "Change the plan" });
  await change.getByLabel("How they pay").selectOption({ label: "Custom terms" });
  await change.getByLabel("Deposit type").selectOption({ label: "Fixed amount" });
  await change.getByLabel("Deposit (NGN)").fill("3000000");
  await change.getByLabel("Number of monthly instalments").fill("6");
  await change.getByRole("button", { name: "Show the schedule" }).click();
  const newSchedule = change.getByRole("region", { name: "The schedule" });
  await expect(newSchedule.getByRole("listitem")).toHaveCount(8);
  await expect(newSchedule.getByRole("listitem").nth(1)).toContainText("₦2,000,000");
  await change.getByRole("button", { name: "Save the new plan" }).click();
  await expect(change.getByRole("alert")).toContainText("Please say why.");
  await change.getByLabel("Why is it changing?").fill("Buyer asked for a shorter plan");
  await change.getByRole("button", { name: "Save the new plan" }).click();
  await expect(page).toHaveURL(new RegExp(`${salePath}$`));
  await expect(page.getByText("Terms: Custom terms")).toBeVisible();
  await expect(card(page, "Schedule").getByRole("listitem")).toHaveCount(7);

  // Cancel: a reason, and where the buyer goes (their only sale).
  await page.getByRole("link", { name: "Cancel the sale" }).click();
  const cancel = page.getByRole("form", { name: "Cancel the sale" });
  await cancel.getByRole("button", { name: "Cancel the sale" }).click();
  await expect(cancel.getByRole("alert")).toContainText("Please say why.");
  await cancel.getByLabel("Why is the sale cancelled?").fill("Buyer withdrew");
  await expect(cancel.getByLabel("Where does the buyer go?")).toHaveValue("negotiation");
  await cancel.getByRole("button", { name: "Cancel the sale" }).click();
  await expect(page.locator("header").getByText("Cancelled", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText("Reason: Buyer withdrew")).toBeVisible();
  await expect(page.getByRole("link", { name: "Change the plan" })).toHaveCount(0);
  await page.goto(buyerUrl);
  await expect(page.locator("header").getByText("Negotiation", { exact: true }).filter({ visible: true })).toBeVisible();
});

test("a sales rep is not offered sales: no Record a sale, and the address shows no access", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await addBuyer(page, `QA Rep Buyer ${Date.now()}`);
  const buyerUrl = page.url();
  await expect(card(page, "Sales")).toContainText("An Owner/Admin records the sale.");
  await expect(page.getByRole("link", { name: "Record a sale" })).toHaveCount(0);
  await page.goto(`${new URL(buyerUrl).pathname}/sales/new`);
  await expect(page.getByText("You do not have access to this.")).toBeVisible();
  await clickSignOut(page);
});

test("terms names and reasons that look like script are shown as plain text", async ({ page }) => {
  test.setTimeout(120_000);
  const script = "<img src=x onerror=alert(1)>";
  let dialogs = 0;
  page.on("dialog", async (dialog) => {
    dialogs += 1;
    await dialog.dismiss();
  });
  await signedIn(page, SEEDED.owner);
  await addBuyer(page, `QA Script Sale ${Date.now()}`);
  await openMainAction(page, "Record a sale");
  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Estate").selectOption({ label: "Cedar Court" });
  await form.getByLabel("Unit", { exact: true }).selectOption({ index: 1 });
  await form.getByLabel("How they pay").selectOption({ label: "Custom terms" });
  await form.getByLabel("Name for these terms (optional)").fill(`${script} terms`);
  await form.getByLabel("Deposit type").selectOption({ label: "Fixed amount" });
  await form.getByLabel("Deposit (NGN)").fill("1000000");
  await form.getByLabel("Number of monthly instalments").fill("2");
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page.getByText(`Terms: ${script} terms`)).toBeVisible();

  await page.getByRole("link", { name: "Cancel the sale" }).click();
  const cancel = page.getByRole("form", { name: "Cancel the sale" });
  await cancel.getByLabel("Why is the sale cancelled?").fill(script);
  await cancel.getByRole("button", { name: "Cancel the sale" }).click();
  await expect(page.getByText(`Reason: ${script}`)).toBeVisible();
  await expect(page.locator("img[src='x']")).toHaveCount(0);
  expect(dialogs).toBe(0);
});
