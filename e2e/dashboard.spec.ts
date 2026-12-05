import { expect, test } from "@playwright/test";
import { greeting, SEEDED, signIn } from "./helpers";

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

  await page.getByRole("navigation").getByRole("link", { name: "Home", exact: true }).filter({ visible: true }).click();
  await page.getByRole("link", { name: /New buyers this month/ }).click();
  await expect(page).toHaveURL(/\/buyers\?enquiredFrom=/);
  await expect(page.getByText(/First enquiry since/).filter({ visible: true })).toBeVisible();
});

test("a sales rep's dashboard has no unassigned list", async ({ page }) => {
  await signIn(page, "rep2@example.com");
  await expect(page.getByRole("heading", { name: greeting() })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Unassigned buyers/ })).toHaveCount(0);
});
