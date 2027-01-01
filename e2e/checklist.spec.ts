import { expect, Page, test } from "@playwright/test";
import { addEstate, addPlan, addPlots, api, newCompany, post } from "./company";
import { dropReadsAtEnd, openMenu, SEEDED, signIn } from "./helpers";

// Part 8.2, slice 4 (doc 19 §B): the checklist on Home.

dropReadsAtEnd(test);

const card = (page: Page) => page.getByRole("region", { name: "Setting up" }).filter({ visible: true });
const line = (page: Page) => page.getByRole("button", { name: /^Setting up: \d+ of 11/ }).filter({ visible: true });
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());

const readyCompany = async (page: Page) => {
  await newCompany(page);
  const estateId = await addEstate(page, "Checklist Estate");
  await addPlots(page, estateId, ["A-1"]);
  await addPlan(page, estateId);
  return estateId;
};
const skipRest = async (page: Page, steps: string[]) => {
  for (const step of steps) expect((await page.request.patch(api("/setup"), { data: { step, skipped: true } })).ok()).toBe(true);
};

test("before the company can sell: the next step is setup, and the list folds but can't be hidden", async ({ page }) => {
  await newCompany(page);
  await page.goto("/dashboard");
  await expect(card(page)).toContainText("1 of 11 done");
  await expect(card(page).getByRole("heading", { name: "Add your first estate" })).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Hide" })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Fold up" }).click();
  await expect(line(page)).toContainText("Next: Your first estate");
  await line(page).click();
  await card(page).getByRole("link", { name: "Add the estate" }).click();
  await expect(page).toHaveURL(/\/setup$/);
});

test("its one button leads to the first payment; then it is one line under Needs attention", async ({ page }) => {
  const estateId = await readyCompany(page);
  await page.goto("/dashboard");
  await expect(card(page)).toContainText("4 of 11 done");
  // The bar says the same as the words, and one button stands out.
  const colours = await card(page).getByTestId("checklist-bar").locator("span").evaluateAll((all) => all.map((one) => getComputedStyle(one).backgroundColor));
  expect(colours.filter((colour) => colour === colours[0])).toHaveLength(4);
  await expect(page.getByRole("link", { name: "Add buyer", exact: true }).filter({ visible: true })).toHaveCount(0);
  await expect(card(page)).toContainText("Company, estate, plots, a plan");
  await expect(card(page).getByRole("link", { name: "Add a buyer" })).toHaveAttribute("href", "/buyers/new");
  await expect(card(page).getByRole("link", { name: "I have a sheet of buyers" })).toHaveAttribute("href", `/imports/new?estateId=${estateId}`);

  const { buyer } = await post(page, "/buyers", { name: "Ngozi Obi", phone: "08031234567", source: "referral" });
  await page.goto("/dashboard");
  await expect(card(page)).toContainText("For Ngozi Obi");
  await expect(card(page).getByRole("link", { name: "Record the sale" })).toHaveAttribute("href", new RegExp(buyer.id));
  // First on the page, above the day's figures.
  const top = async (name: string) => (await page.getByRole("heading", { name }).filter({ visible: true }).boundingBox())!.y;
  expect(await top("Setting up")).toBeLessThan(await top("Needs attention"));

  const units = (await (await page.request.get(api(`/units?estateId=${estateId}`))).json()).data.units;
  const { sale } = await post(page, "/sales", { buyerId: buyer.id, unitId: units[0].id, saleDate: today(), firstDueDate: today(), terms: { depositType: "percent", depositBasisPoints: 3000, instalmentCount: 12, instalmentAmountRule: "equal_split" } });
  await page.goto("/dashboard");
  await expect(card(page).getByRole("link", { name: "Record the payment" })).toHaveAttribute("href", `/payments/new?buyerId=${buyer.id}&saleId=${sale.id}`);

  await post(page, "/payments", { buyerId: buyer.id, saleId: sale.id, amountMinor: 4_500_000_00, paidAt: today(), method: "bank_transfer", senderName: "Ngozi Obi" });
  await page.goto("/dashboard");
  await expect(line(page)).toContainText("Setting up: 5 of 11");
  await expect(card(page)).toHaveCount(0);
  const box = (await line(page).boundingBox())!;
  expect(box.y).toBeGreaterThan(await top("Needs attention"));
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(56);
  await line(page).click();
  await expect(card(page).getByRole("heading", { name: "Invite your sales reps" })).toBeVisible();
});

test("skip for now, ask again, show all; then all set, and closed for good", async ({ page }) => {
  await readyCompany(page);
  await page.goto("/dashboard");
  await expect(card(page).getByText("After the information")).toBeVisible();
  await card(page).getByRole("button", { name: "Skip for now: Invite your sales reps" }).click();
  await expect(card(page).getByRole("link", { name: "Invite your sales reps" })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Show all" }).click();
  await expect(card(page).getByRole("listitem")).toHaveCount(11);
  await card(page).getByRole("button", { name: "Ask me again: Invite your sales reps" }).click();
  await expect(card(page).getByRole("button", { name: "Skip for now: Invite your sales reps" })).toBeVisible();

  await skipRest(page, ["first_payment", "team", "property_info", "campaign", "receipt_details", "import"]);
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "You're all set" }).filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "You're all set" })).toHaveCount(0);
  await page.reload();
  // Home as every other company has it.
  await expect(page.getByRole("heading", { name: "Needs attention" }).or(page.getByRole("link", { name: /Add your first|Add an estate|Add buyer/ })).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("Setting up", { exact: true })).toHaveCount(0);
  expect((await (await page.request.get(api("/auth/me"))).json()).data.organization.settingUp).toBe(false);
});

test("hidden by one Owner only, and found again in the menu", async ({ page }) => {
  await readyCompany(page);
  await page.goto("/dashboard");
  await card(page).getByRole("button", { name: "Hide" }).click();
  await expect(card(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toBeVisible();
  await expect(card(page)).toHaveCount(0);

  await openMenu(page, "Setup checklist");
  await expect(page).toHaveURL(/\/dashboard\?checklist=show/);
  await expect(card(page)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "More" })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Keep it on Home" }).click();
  await page.goto("/dashboard");
  await expect(card(page)).toBeVisible();
});

test("a company from before never sees it, and asks nothing for it", async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page).toHaveURL(/\/dashboard/);
  const asked: string[] = [];
  page.on("request", (request) => request.url().includes("/api/v1/setup") && asked.push(request.url()));
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Needs attention" }).filter({ visible: true })).toBeVisible();
  await expect(page.getByText(/Setting up/)).toHaveCount(0);
  expect(asked).toEqual([]);
});
