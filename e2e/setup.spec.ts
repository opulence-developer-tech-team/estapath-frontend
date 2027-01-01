import { expect, Locator, Page, test } from "@playwright/test";
import { addEstate, addPlan, addPlots, newCompany, post } from "./company";
import { dropReadsAtEnd, greeting, openMenu, SEEDED, signIn } from "./helpers";

// Part 8.2, slice 3 (doc 19 §A): setting up a new company, its words kept on
// the phone, and the way out of each dead end of today.

dropReadsAtEnd(test);

const field = (scope: Page | Locator, label: string) => scope.getByLabel(label, { exact: true }).filter({ visible: true });
const title = (page: Page, name: string) => expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

test("sign-up to the way to the first payment: an estate, 30 plots, one plan", async ({ page }) => {
  await newCompany(page);
  await page.goto("/setup");
  await title(page, "Your first estate");
  await expect(page.getByText("Step 2 of 4. Saved as you go.").filter({ visible: true })).toBeVisible();
  // Setting up is the start of Home, in the bar and in the sidebar.
  const home = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Home", exact: true });
  await expect(home).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByRole("link", { name: "Home", exact: true, includeHidden: false }).filter({ visible: true })).toHaveAttribute("aria-current", "page");
  await page.setViewportSize({ width: 390, height: 844 });

  await field(page, "Estate name").fill("Palm Grove Estate");
  await field(page, "State or region").selectOption("Lagos");
  await page.getByRole("button", { name: "Save and go on" }).click();

  await title(page, "Its plots or houses");
  await field(page, "Plot or house numbers").fill("A-1 to A-30");
  await field(page, "Size").fill("500");
  await field(page, "Price (NGN)").fill("15,000,000");
  await page.getByRole("button", { name: "Save 30 plots and go on" }).click();

  await title(page, "One way to pay");
  await field(page, "Deposit (%)").fill("30");
  await expect(page.getByText("On ₦15,000,000: ₦4,500,000 first, then 12 of ₦875,000")).toBeVisible();
  await page.getByRole("button", { name: "Save and finish" }).click();

  await title(page, "Palm Grove Estate is ready");
  await expect(page.getByRole("link", { name: "I have a sheet of buyers" })).toBeVisible();
  await page.getByRole("link", { name: "Add a buyer" }).click();
  await expect(page).toHaveURL(/\/buyers\/new/);
});

test("the last screen's button follows the records: the sale, then the payment, then Home", async ({ page }) => {
  await newCompany(page);
  const estateId = await addEstate(page, "Follow Estate");
  await addPlots(page, estateId, ["A-1"]);
  await addPlan(page, estateId);
  const { buyer } = await post(page, "/buyers", { name: "Ngozi Obi", phone: "08031234567", source: "referral" });
  await page.goto("/setup");
  await expect(page.getByText("For Ngozi Obi")).toBeVisible();
  await page.getByRole("link", { name: "Record the sale" }).click();
  await expect(page).toHaveURL(new RegExp(`/buyers/${buyer.id}/sales/new`));

  const form = page.getByRole("form", { name: "Record a sale" });
  await form.getByLabel("Unit", { exact: true }).selectOption({ index: 1 });
  await form.getByRole("button", { name: "Show the schedule" }).click();
  await form.getByRole("button", { name: "Save the sale" }).click();
  await expect(page).toHaveURL(/\/sales\/[0-9a-f]{24}/);
  const saleId = page.url().split("/sales/")[1];

  await page.goto("/setup");
  await page.getByRole("link", { name: "Record the payment" }).click();
  await expect(page).toHaveURL(new RegExp(`saleId=${saleId}`));
  await field(page, "Amount (NGN)").fill("4500000");
  await page.getByLabel("How it was paid").selectOption({ label: "Bank transfer" });
  await field(page, "Sender's name (optional)").fill("Ngozi Obi");
  await page.getByRole("button", { name: "Save the payment" }).click();
  // The Owner is told they can confirm it here (dead end 8).
  await expect(page.getByText("Is the money in the bank? You can confirm it now.")).toBeVisible();

  await page.goto("/setup");
  await expect(page).toHaveURL(/\/dashboard/);
});

test("stop halfway: the words are kept on this phone, and another browser goes on at the same step", async ({ page, browser }) => {
  const email = await newCompany(page);
  await page.goto("/setup");
  await field(page, "Estate name").fill("Half Typed Estate");
  await page.getByRole("button", { name: "Add an address, map or description (optional)" }).click();
  await field(page, "Area").fill("Eleko");
  await page.reload();
  await expect(field(page, "Estate name")).toHaveValue("Half Typed Estate");
  // Filled in, so not folded away.
  await expect(field(page, "Area")).toHaveValue("Eleko");
  await page.getByRole("button", { name: "Save and go on" }).click();
  await title(page, "Its plots or houses");
  await field(page, "Plot or house numbers").fill("1-20");
  await page.getByRole("button", { name: "It is one plot called 1-20" }).click();
  await field(page, "Size").fill("650");
  await page.reload();
  await expect(field(page, "Size")).toHaveValue("650");
  await expect(page.getByText("“1-20” is read as one plot.")).toBeVisible();

  // Another browser: the same step, without the words of this phone.
  const other = await (await browser.newContext()).newPage();
  await signIn(other, email, "Str0ng!Passw0rd");
  await expect(other.getByRole("heading", { level: 1, name: greeting("Ada") })).toBeVisible();
  await other.goto("/setup");
  await title(other, "Its plots or houses");
  await expect(field(other, "Plot or house numbers")).toHaveValue("");
  await other.context().close();

  // Signing out takes the words with it.
  const kept = () => page.evaluate(() => Object.keys(localStorage).filter((name) => name.startsWith("estapath:setup:")).length);
  expect(await kept()).toBe(1);
  await page.getByTestId("account-menu").or(page.getByRole("button", { name: /account/i })).first().click();
  await page.getByRole("button", { name: "Sign out" }).or(page.getByRole("menuitem", { name: "Sign out" })).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
  expect(await kept()).toBe(0);
});

test("a second Owner saved the step meanwhile: it says so and shows the next one", async ({ page }) => {
  await newCompany(page);
  await page.goto("/setup");
  await field(page, "Estate name").fill("Twice Estate");
  await addEstate(page, "Twice Estate");
  await page.getByRole("button", { name: "Save and go on" }).click();
  await title(page, "Its plots or houses");
  await expect(page.getByText("This step is already saved. Here is the next one.")).toBeVisible();

  // A number that is taken, with the step still open, is an ordinary refusal:
  // here the same plots went in from the other browser, so it is done.
  const estateId = (await (await page.request.get(`${page.url().replace(/3100.*/, "4100")}/api/v1/estates`)).json()).data.estates[0].id as string;
  await field(page, "Plot or house numbers").fill("A-1");
  await field(page, "Size").fill("500");
  await field(page, "Price (NGN)").fill("15000000");
  await addPlots(page, estateId, ["A-1"]);
  await page.getByRole("button", { name: "Save 1 plot and go on" }).click();
  await title(page, "One way to pay");
});

test("only outright: one tap and save", async ({ page }) => {
  await newCompany(page);
  await addPlots(page, await addEstate(page, "Outright Estate"), ["A-1"]);
  await page.goto("/setup");
  await page.getByText("Everything at once").click();
  await page.getByRole("button", { name: "Save and finish" }).click();
  await title(page, "Outright Estate is ready");
});

test("an existing company, and a sales rep, never see it", async ({ page, browser }) => {
  await signIn(page, SEEDED.owner);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await page.goto("/setup");
  await expect(page).toHaveURL(/\/dashboard/);
  const rep = await (await browser.newContext()).newPage();
  await signIn(rep, SEEDED.rep);
  await expect(rep).toHaveURL(/\/today/);
  await rep.goto("/setup");
  await expect(rep.getByText("You do not have access to this.")).toBeVisible();
  await rep.context().close();
});

// Doc 19 §A4: neither place can gain a field alone.
test("setup's three forms ask exactly what the normal screens ask", async ({ page }) => {
  await newCompany(page);
  const labels = (scope: Locator) =>
    scope.evaluate((form) =>
      [...form.querySelectorAll<HTMLInputElement>("input, select, textarea")].map((input) => `${input.labels?.[0]?.textContent?.trim()}|${input.name}|${input.type}`)
    );
  const form = page.locator("form").filter({ visible: true });
  const fields = async (path: string, open?: string) => {
    await page.goto(path);
    if (open) await page.getByRole("button", { name: open, exact: true }).click();
    await expect(form).toHaveCount(1);
    return labels(form);
  };
  const estate = await fields("/setup");
  expect(estate.length).toBe(7);
  expect(await fields("/estates/new")).toEqual(estate);

  const estateId = await addEstate(page, "Same Fields");
  const plots = await fields("/setup");
  expect(plots.length).toBeGreaterThan(5);
  expect(await fields(`/estates/${estateId}`, "Add many")).toEqual(plots);

  await addPlots(page, estateId, ["A-1"]);
  const plan = await fields("/setup");
  expect(plan.length).toBeGreaterThan(5);
  expect(await fields(`/estates/${estateId}/payment-plans`, "Add plan")).toEqual(plan);
});

test("each dead end of a new company has a way out", async ({ page }) => {
  await newCompany(page);
  const { buyer } = await post(page, "/buyers", { name: "Early Buyer", phone: "08031234599", source: "referral" });

  // Importing without an estate.
  await page.goto("/imports/new");
  await title(page, "New import");
  await page.getByRole("link", { name: "Add an estate" }).click();
  await expect(page).toHaveURL(/\/estates\/new/);

  // A sale without an estate, then without a plot.
  await page.goto(`/buyers/${buyer.id}/sales/new`);
  await page.getByRole("link", { name: "Add an estate" }).click();
  await expect(page).toHaveURL(/\/estates\/new/);
  await field(page, "Estate name").fill("Dead End Estate");
  await page.getByRole("button", { name: "Add estate", exact: true }).click();
  // A new estate's page starts with its plots, not with the AI.
  await title(page, "Dead End Estate");
  await expect(page.getByRole("button", { name: "Add many" })).toBeVisible();
  await expect(page.getByText(/AI not active/).filter({ visible: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Payment plans", exact: true }).click();
  await page.getByRole("link", { name: "Add plots" }).click();
  await expect(page.getByRole("form", { name: "Add many plots or houses" })).toBeVisible();

  await page.goto(`/buyers/${buyer.id}/sales/new`);
  await expect(page.getByText("A sale needs an available plot, and there is none.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Add plots" }).click();
  await expect(page.getByRole("form", { name: "Add many plots or houses" })).toBeVisible();

  // A payment before any sale: why it would be unmatched, and the way.
  await page.goto("/payments/new");
  await expect(page.getByText("Sold a plot? Record the sale first, then its payment.", { exact: false })).toBeVisible();
  await page.getByRole("link", { name: "Find the buyer" }).click();
  await expect(page).toHaveURL(/\/buyers$/);
  await openMenu(page, "Home");
});
