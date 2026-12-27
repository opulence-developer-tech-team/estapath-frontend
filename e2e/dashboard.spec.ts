import { expect, test } from "@playwright/test";
import { greeting, SEEDED, signIn, openMenu } from "./helpers";

// P3-UI: the home dashboard's cards open the lists behind them, and a sales
// rep's dashboard counts only their own buyers.

test("the owner's key-number cards open the filtered buyer list", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Unassigned buyers", exact: false })).toBeVisible();

  const stages = page.getByRole("list", { name: "Buyers by stage" });
  const contacted = stages.getByRole("link", { name: /^Contacted/ });
  const count = Number((await contacted.innerText()).replace(/\D/g, ""));
  await contacted.click();
  await expect(page).toHaveURL(/\/buyers\?stage=contacted/);
  await expect(page.getByRole("list", { name: "Buyers" }).filter({ visible: true }).getByRole("listitem")).toHaveCount(count);

  await openMenu(page, "Home");
  // Phase 7 (16 §2.4): the card and the list it opens count the same people,
  // so it opens the figure's own list, not the buyers list by date.
  const card = page.getByRole("link", { name: /New buyers this month/ });
  const enquired = Number((await card.innerText()).match(/New buyers this month\s+(\d+)/)![1]);
  await card.click();
  await expect(page).toHaveURL(/\/performance\/list\?metric=enquiries/);
  await expect(page.getByTestId("metric-count").filter({ visible: true })).toHaveText(enquired === 1 ? "1 person" : `${enquired} people`);
});

test("a sales rep's dashboard has no unassigned list", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  // A rep's home is Today (Phase 6); the dashboard is under More.
  await openMenu(page, "Dashboard");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { name: greeting() }).filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Unassigned buyers/ })).toHaveCount(0);
});

// P4-S5 (design shots' axe check): the account menu shows the person's
// initials, so its name says them too: a speech user can say what they see
// (WCAG 2.5.3, label in name).
test("the account menu's name includes the initials it shows", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  const menu = page.getByRole("button", { name: /^Account menu/ }).filter({ visible: true });
  const initials = (await menu.innerText()).trim();
  expect(initials).toMatch(/^[A-Z]{1,2}$/);
  await expect(menu).toHaveAccessibleName(`Account menu, ${initials}`);
});

// UI-M B3: each figure says what it counts, in one line under it.
test("the key numbers and attention groups say exactly what they count", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByText(/^Buyers whose first enquiry was on or after .+, whatever their stage now\.$/)).toBeVisible();
  await expect(page.getByText(/^Visits booked .+ to .+, done or still to come; cancelled ones aren't counted\.$/)).toBeVisible();
  await expect(page.getByText(/^Confirmed payments paid on or after .+, less anything reversed\.$/)).toBeVisible();
  await expect(page.getByText("Every buyer in the company, by the stage they're at now.")).toBeVisible();
  await expect(page.getByText("Buyers whose next action was due before today. Lost buyers aren't counted.")).toBeVisible();
});

test("a rep's figures say they cover only their buyers", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  await openMenu(page, "Dashboard");
  await expect(page.getByText(/^Your buyers whose first enquiry was on or after /)).toBeVisible();
  await expect(page.getByText("Your assigned buyers, by the stage they're at now.")).toBeVisible();
});

// 5a QA: choosing the page already showing left the More sheet open over it.
test("choosing the current page under More closes the sheet", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await openMenu(page, "Estates");
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
  await openMenu(page, "Estates");
  await expect(page.getByRole("heading", { level: 1, name: "Estates" })).toBeVisible();
});
