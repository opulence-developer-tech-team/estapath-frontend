import { Browser, expect, Locator, Page, test, TestInfo } from "@playwright/test";
import { atAPersonsSpeed } from "./atAPersonsSpeed";
import { alert, apiAs, auditScreen, greeting, homeAddress, inboxCount, lookAroundFirst, navTo, NEW_PASSWORD, newPerson, nextEmail, notice, Person, qaEmail, readResults, resetResults, Scenario, seedPassword, SEEDED } from "./support";
import { button, field, form, heading1, ID, link, naira, newCompany, nextPhone, noSideways, OWNER, region, seeText, signInAs } from "./office";
import { lagosDay, letters, readApi, shown } from "./today";
import { WALKTHROUGH } from "./walkthrough.config";

// Phase 8 walkthrough, Part 8.2 (doc 19): a new company from sign-up to its
// first payment, timed at a person's speed; stopping halfway; the checklist;
// an invited rep's tour; signing in with Google, with THE TEST GOOGLE SERVICE
// (estapath-backend/tests/helpers/googleTestService.ts), which is never
// Google. Runs after phase-8.spec.ts; numbering carries on from it.
//
// Every company, person, sale and payment here is this run's own.
test.describe.configure({ mode: "serial" });

const PHASE = "8b";
const LIMIT_SECONDS = 60 * 60;
const clean = { unlabeled: [], unnamedButtons: [], noFocusStyle: [] };

interface Company {
  name: string;
  email: string;
  id: string;
  estate: string;
  estateId: string;
  buyer: string;
}
const state: { company?: Company; rep?: { email: string; link: string } } = {};
const need = <T,>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`Not run: it needs ${what}, and that step failed.`);
  return value;
};
const made = async (person: Person, path: string, data: unknown, method: "post" | "patch" = "post") => {
  const res = await apiAs(person).write(method, path, data);
  expect(res.ok(), `${method} ${path}: ${res.status()}`).toBe(true);
  return (await res.json()).data;
};
const card = (page: Page) => page.getByRole("region", { name: "Setting up" }).filter(shown);
const line = (page: Page) => page.getByRole("button", { name: /^Setting up: \d+ of \d+/ }).filter(shown);
const tour = (page: Page) => page.getByRole("dialog").filter({ has: page.getByRole("button", { name: "Skip", exact: true }) });
const many = (page: Page) => page.locator("form").filter(shown);
const goHome = async (page: Page) => {
  await page.goto("/dashboard");
  await expect(heading1(page, greeting())).toBeVisible();
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name, PHASE);
});

// ── 111. The first hour ─────────────────────────────────────────────────────

test("111. From the sign-up page to the first payment, at a person's speed", async ({ browser }, testInfo) => {
  test.setTimeout(60 * 60_000);
  const s = new Scenario(testInfo, "111", "A new company, from opening sign-up to a recorded payment: 44 plots at three prices, one plan, one buyer, one sale, one payment (Owner/Admin). Each step's time is in the results", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const person = atAPersonsSpeed(page);
  const email = qaEmail("hour", testInfo.project.name, ID);
  const name = `QA First Hour ${letters()}`;
  const estate = `QA Palm ${letters()}`;
  const buyer = `QA Ngozi ${letters()}`;

  await s.step("Sign up: company, name, email, password", "The code page", async () => {
    await page.goto("/sign-up");
    await expect(button(page, "Create account")).toBeEnabled();
    await person.look();
    await person.type(field(page, "Company name"), name);
    await person.type(field(page, "First name"), "Ada");
    await person.type(field(page, "Last name"), "Obi");
    await person.type(field(page, "Work email"), email);
    await person.type(field(page, "Password"), NEW_PASSWORD);
    await person.type(field(page, "Confirm password"), NEW_PASSWORD);
    await person.tap(button(page, "Create account"));
    await expect(page).toHaveURL(/\/verify-email/);
  }, { critical: true });
  await s.step("Open the email and type its code", "Signed in, and setup asks for the first estate. The company step is already done", async () => {
    await person.openEmail();
    await person.type(field(page, "Code"), (await nextEmail(email, 0)).code!);
    await person.tap(button(page, "Verify email"));
    await expect(heading1(page, "Your first estate")).toBeVisible();
    await expect(page.getByText("Step 2 of 4. Saved as you go.").filter(shown)).toBeVisible();
  }, { critical: true });
  await s.step("The first estate: its name, state and city", "Saved; setup asks for its plots", async () => {
    await person.look();
    await person.type(field(page, "Estate name"), estate);
    await person.choose(field(page, "State or region"), "Lagos");
    await person.type(field(page, "City or town"), "Epe");
    await person.tap(button(page, "Save and go on"));
    await expect(heading1(page, "Its plots or houses")).toBeVisible();
  }, { critical: true });
  await s.step("44 plots at three prices, in one save", "“Save 44 plots and go on”; setup asks for a way to pay", async () => {
    await person.look();
    const fill = async (scope: Page | Locator, numbers: string, size: string, price: string) => {
      await person.type(field(scope, "Plot or house numbers"), numbers);
      await person.type(field(scope, "Size"), size);
      await person.type(field(scope, "Price (NGN)"), price);
    };
    await fill(page, "A-01 to A-30", "500", "15000000");
    await person.tap(button(page, "Add plots at another price"));
    await fill(page.getByRole("group", { name: "Group 2" }), "B-1 to B-10", "600", "18000000");
    await person.tap(button(page, "Add plots at another price"));
    await fill(page.getByRole("group", { name: "Group 3" }), "C-1 to C-4", "1000", "27500000");
    await person.tap(button(page, "Save 44 plots and go on"));
    await expect(heading1(page, "One way to pay")).toBeVisible();
  }, { critical: true });
  await s.step("One way to pay: 30% first, then 12 months", "An example in naira as it is typed; the estate is ready", async () => {
    await person.look();
    await person.type(field(page, "Deposit (%)"), "30");
    await expect(page.getByText(/^On ₦[\d,]+: ₦[\d,]+ first, then 12 of ₦[\d,]+/).filter(shown)).toBeVisible();
    await person.tap(button(page, "Save and finish"));
    await expect(heading1(page, `${estate} is ready`)).toBeVisible();
  }, { critical: true });
  await s.shot(page, "ready");
  await s.step("Add the first buyer", "The buyer's page", async () => {
    await person.look();
    await person.tap(link(page, "Add a buyer"));
    await expect(heading1(page, "Add a buyer")).toBeVisible();
    await person.look();
    await person.type(field(page, "Full name"), buyer);
    await person.type(field(page, "Phone number"), nextPhone());
    await person.choose(field(page, "Where did they come from?"), { label: "Referral" });
    await person.tap(button(page, "Add buyer"));
    await expect(heading1(page, buyer)).toBeVisible();
  }, { critical: true });
  let sale = "";
  await s.step("Home's next step is their sale; record it", "The sale of plot A-01: the deposit, 12 instalments and their total", async () => {
    await navTo(page, "Home");
    await expect(card(page).getByText(`For ${buyer}`)).toBeVisible();
    await person.look();
    await person.tap(link(card(page), "Record the sale"));
    const sheet = form(page, "Record a sale");
    await person.look();
    await person.choose(field(sheet, "Unit"), { label: `A-01 · ${naira(15_000_000)}` });
    await person.tap(button(sheet, "Show the schedule"));
    await expect(region(sheet, "The schedule").getByRole("listitem")).toHaveCount(14);
    await person.look();
    await person.tap(button(sheet, "Save the sale"));
    await expect(page).toHaveURL(/\/sales\/[a-f0-9]{24}$/);
    await expect(heading1(page, "Unit A-01")).toBeVisible();
    sale = new URL(page.url()).pathname;
  }, { critical: true });
  await s.step("Home's next step is their payment; record it", "Recorded, and the Owner is told that they can confirm it now", async () => {
    await navTo(page, "Home");
    await person.look();
    await person.tap(link(card(page), "Record the payment"));
    const payment = form(page, "Record a payment");
    await person.look();
    await person.type(field(payment, "Amount (NGN)"), "4500000");
    await person.choose(field(payment, "How it was paid"), { label: "Bank transfer" });
    await person.type(field(payment, "Sender's name (optional)"), "Ngozi Obi");
    await person.tap(button(payment, "Save the payment"));
    await expect(page).toHaveURL(/\/payments\/[a-f0-9]{24}$/);
    await seeText(page, "Is the money in the bank? You can confirm it now.");
  }, { critical: true });
  await s.shot(page, "first-payment");

  await s.step("Add up the steps above, from the results file", "Under 1 hour", async () => {
    const steps = readResults(testInfo.project.name, PHASE).filter((record) => record.scenario === "111");
    const seconds = steps.reduce((total, record) => total + record.seconds, 0);
    expect(seconds).toBeLessThan(LIMIT_SECONDS);
    return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s, ${person.filled()} fields filled in: ${steps.map((record) => `${record.ref} ${record.seconds} s`).join(", ")}. A script's time: it never looks for a word or doubts one.`;
  });
  const { organization } = await readApi(owner.context.request, "/auth/me");
  const { estates } = await readApi(owner.context.request, "/estates");
  state.company = { name, email, id: organization.id, estate, estateId: estates[0].id, buyer };
  await s.step("The sale's figures, and nothing stands between them and the plot's price", "₦15,000,000, with ₦4,500,000 waiting to be verified", async () => {
    const { sale: saved } = await readApi(owner.context.request, sale);
    expect(saved.priceMinor).toBe(15_000_000_00);
    await page.goto(sale);
    await expect(region(page, "Payments")).toContainText(naira(4_500_000));
  });
  await owner.context.close();
});

// ── 112. Stopping halfway ───────────────────────────────────────────────────

test("112. Stop halfway and carry on, on the same phone and in another browser", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "112", "An Owner types half an estate, reloads, looks around, and carries on in another browser; the code is typed there with their password (Owner/Admin)", PHASE);
  const phone = await newPerson(browser, testInfo);
  const laptop = await newPerson(browser, testInfo);
  const { page } = phone;
  const email = qaEmail("halfway", testInfo.project.name, ID);
  const estate = `QA Halfway ${letters()}`;

  await s.step("Sign up here, and type the code in another browser", "There the code alone isn't enough: it asks for the password chosen at sign-up", async () => {
    await page.goto("/sign-up");
    await expect(button(page, "Create account")).toBeEnabled();
    await field(page, "Company name").fill(`QA Halfway Homes ${ID}`);
    await field(page, "First name").fill("Ada");
    await field(page, "Last name").fill("Walker");
    await field(page, "Work email").fill(email);
    await field(page, "Password").fill(NEW_PASSWORD);
    await field(page, "Confirm password").fill(NEW_PASSWORD);
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
    await laptop.page.goto(`/verify-email?email=${encodeURIComponent(email)}`);
    await field(laptop.page, "Code").fill((await nextEmail(email, 0)).code!);
    await button(laptop.page, "Verify email").click();
    await seeText(laptop.page, `Your email is confirmed. Type the password you chose when you signed up QA Halfway Homes ${ID}.`);
    await field(laptop.page, "Password").fill("N0t!TheOne");
    await button(laptop.page, "Sign in").click();
    await seeText(laptop.page, "That password is incorrect.");
    await field(laptop.page, "Password").fill(NEW_PASSWORD);
    await button(laptop.page, "Sign in").click();
    await expect(laptop.page).toHaveURL(/\/setup$/, { timeout: 60_000 });
  }, { critical: true });
  await s.step("Sign in here, open setup, type half an estate and reload", "The words are still there", async () => {
    await signInAs(phone, { ...OWNER, email, password: () => NEW_PASSWORD, firstName: "Ada" });
    await link(card(page), "Add the estate").click();
    await expect(heading1(page, "Your first estate")).toBeVisible();
    await field(page, "Estate name").fill(estate);
    await field(page, "City or town").fill("Epe");
    await page.reload();
    await expect(field(page, "Estate name")).toHaveValue(estate);
    await expect(field(page, "City or town")).toHaveValue("Epe");
  });
  await s.step("Save it, then “Look around first”", "Home, whose next step is the plots", async () => {
    await button(page, "Save and go on").click();
    await expect(heading1(page, "Its plots or houses")).toBeVisible();
    await lookAroundFirst(page);
    await expect(heading1(page, greeting("Ada"))).toBeVisible();
    await expect(card(page).getByRole("heading", { name: "Add its plots or houses" })).toBeVisible();
  });
  await s.step("Open setup in the other browser", "It carries on at the plots, for the same estate", async () => {
    await laptop.page.goto("/setup");
    await expect(heading1(laptop.page, "Its plots or houses")).toBeVisible();
  });
  await s.step("“A-1 to B-30”, “A-30 to A-1”, a number twice, then “1-20”", "Each says what is wrong; “1-20” says which way it was read, with one tap for the other", async () => {
    const plots = many(laptop.page);
    const numbers = field(plots, "Plot or house numbers");
    await field(plots, "Size").fill("500");
    await field(plots, "Price (NGN)").fill("15000000");
    await numbers.fill("A-1 to B-30");
    await expect(plots.getByText(/goes across two letters/)).toBeVisible();
    await numbers.fill("A-30 to A-1");
    await expect(plots.getByText(/runs backwards/)).toBeVisible();
    await numbers.fill("A-1, a-1");
    await button(plots, "Save 2 plots and go on").or(plots.getByRole("button", { name: /^Save/ })).first().click();
    await expect(plots.getByText(/is in the list twice/).first()).toBeVisible();
    await numbers.fill("1-20");
    await expect(plots.getByText("“1-20” is read as 20 plots, 1 to 20.")).toBeVisible();
    await button(plots, "It is one plot called 1-20").click();
    await button(plots, "It is 20 plots, 1 to 20").click();
    await button(laptop.page, "Save 20 plots and go on").click();
    await expect(heading1(laptop.page, "One way to pay")).toBeVisible();
  });
  await s.step("Save the plan there; open setup here again", "“… is ready” in both", async () => {
    await laptop.page.getByText("Everything at once").filter(shown).first().click();
    await button(laptop.page, "Save and finish").click();
    await expect(heading1(laptop.page, `${estate} is ready`)).toBeVisible();
    await page.goto("/setup");
    await expect(heading1(page, `${estate} is ready`)).toBeVisible();
  });
  await s.step("One new price for the 20 plots, on the Units screen", "“20 plots: ₦15,000,000 becomes ₦16,500,000”, saved, with a line in the activity log", async () => {
    const { estates } = await readApi(phone.context.request, "/estates");
    await page.goto(`/estates/${estates[0].id}`);
    await button(page, "Change prices").click();
    const change = form(page, "Change the price of many");
    await field(change, "New price of each (NGN)").fill("16500000");
    await expect(change.getByText("20 plots: ₦15,000,000 becomes ₦16,500,000")).toBeVisible();
    await button(change, "Change 20 prices").click();
    await seeText(page, "20 prices changed.");
    const { units } = await readApi(phone.context.request, `/units?estateId=${estates[0].id}`);
    expect((units as { priceMinor: number }[]).every((unit) => unit.priceMinor === 16_500_000_00)).toBe(true);
  });
  await s.shot(page, "one-new-price");
  for (const person of [phone, laptop]) await person.context.close();
});

// ── 113. The checklist ──────────────────────────────────────────────────────

test("113. The checklist, each step skipped once and done once, to its end", async ({ browser }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const s = new Scenario(testInfo, "113", "After the first payment: each recommended step is skipped and asked for again, then done from its own button, until “You're all set” (Owner/Admin)", PHASE);
  const company = need(state.company, "the company of scenario 111");
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const openList = async () => {
    await goHome(page);
    await line(page).or(card(page)).first().waitFor();
    if (await line(page).count()) await line(page).click();
    await expect(card(page)).toBeVisible();
  };
  const showAll = async () => {
    const all = button(card(page), "Show all");
    if (await all.count()) await all.click();
  };

  await s.step("Sign in; Home after the first payment", "The checklist is one line, under what needs attention: 5 of 11", async () => {
    await signInAs(owner, { ...OWNER, email: company.email, password: () => NEW_PASSWORD, firstName: "Ada" });
    await expect(line(page)).toContainText("Setting up: 5 of 11");
    await expect(card(page)).toHaveCount(0);
    const top = (await page.getByRole("heading", { name: "Needs attention" }).filter(shown).boundingBox())!.y;
    expect((await line(page).boundingBox())!.y).toBeGreaterThan(top);
  }, { critical: true });

  const skipOnce = (step: string) =>
    s.step(`Skip “${step}” for now, then ask for it again`, "Marked as skipped, then open again", async () => {
      await openList();
      await showAll();
      await button(card(page), `Skip for now: ${step}`).click();
      await button(card(page), `Ask me again: ${step}`).click();
      await expect(button(card(page), `Skip for now: ${step}`)).toBeVisible();
    });
  for (const step of ["Invite your sales reps", "Property information for the AI", "Receipt details", "Import buyers and payments"]) await skipOnce(step);
  await s.step("The two steps that wait for another", "The sales AI “After the information”, the campaign “After the sales AI”; neither can be skipped yet", async () => {
    await openList();
    await showAll();
    await expect(card(page).getByRole("listitem").filter({ hasText: "Turn on the sales AI" })).toContainText("After the information");
    await expect(card(page).getByRole("listitem").filter({ hasText: "First campaign" })).toContainText("After the sales AI");
  });
  await s.shot(page, "checklist");

  await s.step("Hide the checklist, and find it again in the menu", "Gone from Home; back from “Setup checklist”", async () => {
    await openList();
    await button(card(page), "Hide").click();
    await expect(card(page)).toHaveCount(0);
    await navTo(page, "Setup checklist");
    await expect(card(page)).toBeVisible();
    await button(card(page), "Keep it on Home").click();
    await expect(notice(page)).toContainText("The checklist is on Home again.");
  });

  // Each is opened from the checklist and done on the normal screen for it.
  const openStep = async (title: string, action: string) => {
    await openList();
    await expect(card(page).getByRole("heading", { name: title })).toBeVisible();
    await link(card(page), action).click();
  };
  await s.step("“Invite a rep”", "Team; the invitation is sent, and the next step is the property information", async () => {
    await openStep("Invite your sales reps", "Invite a rep");
    const email = qaEmail("tour", testInfo.project.name, ID);
    await field(page, "Email").fill(email);
    await field(page, "First name (optional)").fill("Kemi");
    await button(page, "Send invitation").click();
    await expect(notice(page)).toContainText(`Invitation sent to ${email}.`);
    state.rep = { email, link: (await nextEmail(email, 0)).link! };
  });
  await s.step("“Add the information”: everything the AI needs, then approve it", "Approved; the next step is the sales AI", async () => {
    await openStep("Add property information for the AI", "Add the information");
    await expect(page).toHaveURL(new RegExp(`/estates/${company.estateId}/information`));
    const { market } = await readApi(owner.context.request, "/organizations/current/market");
    const { paymentPlans } = await readApi(owner.context.request, `/payment-plans?estateId=${company.estateId}`);
    const { version } = await made(owner, "/property-info", { estateId: company.estateId });
    await made(owner, `/property-info/${version.id}`, {
      content: {
        prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 15_000_000_00 }],
        paymentPlans: [{ paymentPlanId: paymentPlans[0].id, summary: "30% deposit, then 12 monthly instalments" }],
        titleDocuments: [{ type: "c_of_o", status: "obtained" }],
        infrastructure: [{ item: "Perimeter fence", status: "done" }],
        inspection: { days: ["saturday"], times: "10am to 2pm", meetingPoint: "Estate gate", videoAvailable: false },
        approvedOffers: [],
        faqs: (market.buyerQuestions as { key: string; question: string }[]).map(({ key, question }) => ({ key, question, answer: "Confirmed by the office." })),
        locationDescription: "Five minutes from the expressway.",
        included: ["Survey plan"],
        extraFees: [],
        noExtraFees: true,
      },
    }, "patch");
    await page.reload();
    await button(region(page, "Draft version 1"), "Review and approve").click();
    await button(region(page, "Review draft version 1"), "Approve this version").click();
    await expect(region(page, "Approved version 1")).toBeVisible();
    return "Typed through the API (phase 5 types it by hand); approved on the screen.";
  });
  await skipOnce("Turn on the sales AI");
  await s.step("“Open the sales AI” and switch it on", "AI ready", async () => {
    await openStep("Turn on the sales AI", "Open the sales AI");
    const toggle = page.getByRole("switch", { name: "Estapath AI for this estate" }).filter(shown);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
  });
  await skipOnce("First campaign");
  await s.step("“Add a campaign”", "The campaign and its code", async () => {
    await openStep("Add your first campaign", "Add a campaign");
    const name = `QA First Campaign ${letters()}`;
    await field(page, "Campaign name").fill(name);
    await field(page, "Platform").selectOption({ label: "TikTok" });
    await field(page, "WhatsApp number").fill("0803 100 2000");
    await button(page, "Add campaign").click();
    await expect(heading1(page, name)).toBeVisible();
  });
  await s.step("“Add the details” for receipts", "Address and registration number saved", async () => {
    await openStep("Add your receipt details", "Add the details");
    const details = region(page, "On receipts and statements");
    await field(details, "Address (optional)").fill("12 Admiralty Way, Lekki");
    await field(details, "Company registration number (optional)").fill("RC 123456");
    await button(details, "Save address and number").click();
    await expect.poll(async () => (await readApi(owner.context.request, "/organizations/current")).organization.registrationNumber).toBe("RC 123456");
  });
  await s.step("“Import a sheet”: one buyer, their sale and its first payment", "Imported", async () => {
    await openStep("Import buyers and payments", "Import a sheet");
    const phone = nextPhone();
    const sheet = [
      "Buyer,Phone,Plot,Price,Plan,Sale date,Payment date,Amount,Reference",
      `QA Sheet ${letters()},${phone},B-1,18000000,"30% deposit, 12 months",${lagosDay(-40)},${lagosDay(-40)},5400000,QA-${ID}-1`,
    ].join("\n");
    await field(page, "Spreadsheet").setInputFiles({ name: "qa-first.csv", mimeType: "text/csv", buffer: Buffer.from(sheet) });
    await button(page, "Upload and read").click();
    await expect(page.getByRole("heading", { name: "Which column is which?" })).toBeVisible({ timeout: 120_000 });
    await button(page, "Save and read the rows").click();
    await expect(page.getByRole("heading", { name: "Review the rows" })).toBeVisible({ timeout: 120_000 });
    await button(page, "Check the totals").click();
    await expect(page.getByRole("heading", { name: "Check the totals" })).toBeVisible({ timeout: 180_000 });
    await button(page, "Confirm and import").click();
    await expect(page.getByRole("heading", { name: "Imported", exact: true })).toBeVisible({ timeout: 300_000 });
  });
  await s.step("Home, with everything done", "“You're all set”. Close it: it doesn't come back", async () => {
    await goHome(page);
    await expect(page.getByRole("heading", { name: "You're all set" }).filter(shown)).toBeVisible();
    await s.shot(page, "all-set");
    await button(page, "Close").click();
    await expect(page.getByRole("heading", { name: "You're all set" })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Needs attention" }).filter(shown)).toBeVisible();
    await expect(page.getByText(/Setting up|all set/)).toHaveCount(0);
  });
  await owner.context.close();
});

// ── 114. The rep's tour ─────────────────────────────────────────────────────

test("114. The invited rep's first sign-in", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "114", "The rep joins, sees the tour over Today once, and again when they ask (sales rep)", PHASE);
  const invited = need(state.rep, "the invitation of scenario 113");
  const rep = await newPerson(browser, testInfo);
  const other = await newPerson(browser, testInfo);
  const { page } = rep;

  // 19 §D9: an unfinished sign-up is no account, so the invitation still works.
  await s.step("Before opening the link, press “Create account” with the same email by mistake, and leave at the code", "The code page; the link in the next step still opens, and they are in the company that invited them", async () => {
    const already = inboxCount(invited.email);
    await page.goto("/sign-up");
    await expect(button(page, "Create account")).toBeEnabled();
    await field(page, "Company name").fill(`QA By Mistake ${ID}`);
    await field(page, "First name").fill("Kemi");
    await field(page, "Last name").fill("Mistake");
    await field(page, "Work email").fill(invited.email);
    await field(page, "Password").fill("M1staken!Passw0rd");
    await field(page, "Confirm password").fill("M1staken!Passw0rd");
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
    expect((await nextEmail(invited.email, already)).code).toBeTruthy();
  });
  await s.step("Open the emailed link and join", "Today, with the tour over it: three cards, because this rep may not record payments", async () => {
    await page.goto(invited.link);
    await field(page, "Last name").fill(letters());
    await field(page, "Password").fill(NEW_PASSWORD);
    await field(page, "Confirm password").fill(NEW_PASSWORD);
    await button(page, "Join team").click();
    await expect(page).toHaveURL(homeAddress(true), { timeout: 60_000 });
    await expect(tour(page).getByRole("heading", { name: "Start with Today" })).toBeVisible();
    await expect(tour(page)).toContainText("1 of 3");
  }, { critical: true });
  await s.shot(page, "tour");
  await s.step("Next, Back, Next, to the last card, and Start", "Each card in turn, nothing about payments; then Today", async () => {
    await button(tour(page), "Next").click();
    await expect(tour(page).getByRole("heading", { name: "Everything about a buyer" })).toBeVisible();
    await button(tour(page), "Back").click();
    await expect(tour(page)).toContainText("1 of 3");
    await button(tour(page), "Next").click();
    await button(tour(page), "Next").click();
    await expect(tour(page).getByRole("heading", { name: "On a group day" })).toBeVisible();
    const saved = page.waitForResponse((res) => res.url().endsWith("/auth/me/first-steps"));
    await button(tour(page), "Start").click();
    expect((await saved).ok()).toBe(true);
    await expect(tour(page)).toHaveCount(0);
    await seeText(page, "Buyers given to you will appear here");
  });
  await s.step("Sign in on another device", "Today, without the tour, and nothing about setting up", async () => {
    await signInAs(other, { email: invited.email, password: () => NEW_PASSWORD, firstName: "Kemi", isRep: true });
    await seeText(other.page, "Buyers given to you will appear here");
    await expect(tour(other.page)).toHaveCount(0);
    await expect(other.page.getByText(/Setting up|Setup checklist/).filter(shown)).toHaveCount(0);
  });
  await s.step("More, “Show me around”, and Skip", "The tour again, and it closes", async () => {
    await navTo(other.page, "Show me around");
    await expect(tour(other.page).getByRole("heading", { name: "Start with Today" })).toBeVisible();
    await button(tour(other.page), "Skip").click();
    await expect(tour(other.page)).toHaveCount(0);
  });
  await s.step("Open setup by its address", "“You do not have access to this.”", async () => {
    await other.page.goto("/setup");
    await seeText(other.page, "You do not have access to this.");
  });
  for (const person of [rep, other]) await person.context.close();
});

// ── 115. Nothing for an existing company; the staff console ─────────────────

test("115. An existing company sees no setup; our staff see how long the new one took", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "115", "A company from before Part 8.2 has no setup, no checklist and no first hour; the new company's first hour is in the staff console (Owner/Admin, platform staff)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const staff = await newPerson(browser, testInfo);
  const { page } = staff;
  await s.step("The seeded Owner signs in, and opens setup by its address", "Home as always, both times", async () => {
    await signInAs(owner, OWNER);
    await expect(owner.page.getByRole("heading", { name: "Needs attention" }).filter(shown)).toBeVisible();
    await expect(owner.page.getByText(/Setting up/).filter(shown)).toHaveCount(0);
    await owner.page.goto("/setup");
    await expect(owner.page).toHaveURL(/\/dashboard/);
  });
  const find = async (name: string) => {
    const search = page.getByRole("search").filter(shown);
    await field(search, "Search by company name").fill(name);
    await button(search, "Search").click();
    await expect(page.getByRole("listitem").filter({ hasText: name }).filter(shown).first()).toBeVisible();
  };
  await s.step("Staff sign in and look for the seeded company", "No “First hour”", async () => {
    await page.goto("/platform-admin/login");
    await field(page, "Email").fill(SEEDED.platformAdmin);
    await button(page, "Continue").click();
    await field(page, "Password").fill(seedPassword());
    await button(page, "Sign in").click();
    await expect(page.getByRole("heading", { name: "Organisations" }).filter(shown)).toBeVisible();
    await find(SEEDED.demoOrg);
    await expect(page.getByRole("button", { name: /^First hour/ }).filter(shown)).toHaveCount(0);
  });
  await s.step("Open the first hour of the company of scenario 111", "Four times and the minutes to the first payment; no name of a person, no amount", async () => {
    const { name, buyer, estate } = need(state.company, "the company of scenario 111");
    await find(name);
    await button(page, `First hour of ${name}`).click();
    const sheet = page.getByRole("dialog", { name: `First hour of ${name}` });
    await expect(sheet.getByText(/ from the start to the first payment\.$/)).toBeVisible();
    for (const words of [buyer, estate, "₦"]) await expect(sheet).not.toContainText(words);
    return `Shown: "${await sheet.getByText(/ from the start to the first payment\.$/).innerText()}"`;
  });
  await s.shot(page, "first-hour");
  for (const person of [owner, staff]) await person.context.close();
});

// ── 116. Google, with the test service ──────────────────────────────────────

const google = (page: Page) => page.getByRole("button", { name: /^Sign (in|up) with Google$/ }).filter(shown);
const through = async (page: Page, who: { email: string; firstName?: string; lastName?: string }) => {
  await google(page).click();
  await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(who.email);
  if (who.firstName) await page.getByLabel("First name").fill(who.firstName);
  if (who.lastName) await page.getByLabel("Last name").fill(who.lastName);
  await page.getByRole("button", { name: "Continue" }).click();
};
const googlePerson = async (browser: Browser, testInfo: TestInfo) => {
  const person = await newPerson(browser, testInfo);
  const addresses: string[] = [];
  person.page.on("framenavigated", (frame) => frame.url().startsWith(WALKTHROUGH.appUrl) && addresses.push(frame.url()));
  return { ...person, addresses };
};

test("116. Sign in with Google (the test Google service, never Google)", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "116", "With the TEST Google service: a new company, an account joined with its password once, a sales rep refused, and somebody who says no (Owner/Admin, sales rep)", PHASE);
  const fresh = await googlePerson(browser, testInfo);
  const email = qaEmail("google", testInfo.project.name, ID);
  const password = { ...OWNER, password: () => NEW_PASSWORD, firstName: "Ada" };

  await s.step("New: sign up with Google, and give the company's name", "One question; then setup", async () => {
    const { page } = fresh;
    await page.goto("/sign-up");
    await through(page, { email, firstName: "Ada", lastName: "Obi" });
    await seeText(page, "One thing Google can't tell us");
    await s.shot(page, "google-company");
    await field(page, "Company name").fill(`QA Google Homes ${ID}`);
    await button(page, "Create my company").click();
    await expect(page).toHaveURL(/\/setup$/, { timeout: 60_000 });
  });
  await s.step("Its checklist", "One step more than others have: “Set a password”", async () => {
    await lookAroundFirst(fresh.page);
    await button(card(fresh.page), "Show all").click();
    await expect(card(fresh.page).getByText("Set a password", { exact: true }).first()).toBeVisible();
  });
  await s.step("Sign out, and in with Google", "Signed in at once", async () => {
    await fresh.context.clearCookies();
    await fresh.page.goto("/sign-in");
    await through(fresh.page, { email });
    await expect(heading1(fresh.page, greeting("Ada"))).toBeVisible();
  });

  const joined = await googlePerson(browser, testInfo);
  const theirs = qaEmail("joined", testInfo.project.name, ID);
  await s.step("Joined: an Owner with a password goes through Google", "Asked for the password once; a wrong one is refused; an email says that Google was joined", async () => {
    const { page } = joined;
    await newCompany(page, `QA Joined Homes ${ID}`, theirs);
    const before = inboxCount(theirs);
    await joined.context.clearCookies();
    await page.goto("/sign-in");
    await through(page, { email: theirs });
    await seeText(page, "You already have an Estapath account. Sign in with your password once; after that, Google opens it.");
    await field(page, "Password").fill("N0t!TheOne");
    await button(page, "Sign in").click();
    await expect(alert(page)).toContainText("That password is incorrect.");
    await field(page, "Password").fill(password.password());
    await button(page, "Sign in").click();
    await expect(page).toHaveURL(/\/dashboard|\/setup/, { timeout: 60_000 });
    expect((await nextEmail(theirs, before)).subject).toMatch(/Google/);
  });
  await s.step("Sign out, and in with Google", "Signed in at once: no password", async () => {
    await joined.context.clearCookies();
    await joined.page.goto("/sign-in");
    await through(joined.page, { email: theirs });
    await expect(heading1(joined.page, greeting("Ada"))).toBeVisible();
  });

  const refused = await googlePerson(browser, testInfo);
  await s.step("Refused: a sales rep goes through Google", "Told why, with their email filled in; their password still opens Today", async () => {
    const { page } = refused;
    await page.goto("/sign-in");
    await through(page, { email: SEEDED.rep });
    await seeText(page, "Google is for Owners and Admins. Sign in with your email and password.");
    await field(page, "Password").fill(seedPassword());
    await button(page, "Sign in").click();
    await expect(page).toHaveURL(homeAddress(true), { timeout: 60_000 });
  });
  const unsure = await googlePerson(browser, testInfo);
  await s.step("Said no: “No, go back” on Google's page", "Back at the form, and the button works again", async () => {
    const { page } = unsure;
    await page.goto("/sign-in");
    await google(page).click();
    await button(page, "No, go back").click();
    await seeText(page, "You didn't finish with Google. Try again, or use your email.");
    await expect(google(page)).toBeEnabled();
  });
  await s.step("Every address these four browsers opened on Estapath, and what they keep", "No email, name, code, state or reason in any of them", async () => {
    const all = [fresh, joined, refused, unsure].flatMap(({ addresses }) => addresses);
    // The code page after an ordinary sign-up carries the email the person typed there.
    const found = all.filter((address) => !address.includes("/verify-email") && /@|%40|email|name=|code=|state=|reason|error/i.test(new URL(address).search + new URL(address).hash));
    expect(found.map((address) => new URL(address).pathname)).toEqual([]);
    const kept = await Promise.all([fresh, joined, refused, unsure].map(({ page }) => page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))));
    for (const words of kept) expect(words).not.toMatch(/@example\.com|id_token|access_token/);
    return `${all.length} addresses.`;
  });
  for (const person of [fresh, joined, refused, unsure]) await person.context.close();
});

// ── 117. Labels, names, focus and width ─────────────────────────────────────

test("117. The new screens with the keyboard, and nothing wider than the screen", async ({ browser }, testInfo) => {
  test.setTimeout(20 * 60_000);
  const s = new Scenario(testInfo, "117", "Labels, names and a visible focus on setup, the checklist, the many-plots forms and the staff console's first hour (Owner/Admin)", PHASE);
  const owner = await newPerson(browser, testInfo);
  const { page } = owner;
  const check = async () => {
    await noSideways(page);
    expect(await auditScreen(page)).toEqual(clean);
  };
  await s.step("A new company's first step", "Every field has a label, every button a name, and focus shows", async () => {
    await newCompany(page, `QA Keyboard Homes ${ID}`, qaEmail("keyboard", testInfo.project.name, ID));
    await page.goto("/setup");
    await expect(field(page, "Estate name")).toBeEnabled();
    await check();
  }, { critical: true });
  await s.step("The plots, with two groups", "The same", async () => {
    await field(page, "Estate name").fill(`QA Keyboard ${letters()}`);
    await page.keyboard.press("Enter");
    await expect(heading1(page, "Its plots or houses")).toBeVisible();
    await button(page, "Add plots at another price").click();
    await check();
  });
  await s.step("The plan, then the last screen", "The same", async () => {
    const first = page.getByRole("group", { name: "Group 1" });
    await field((await first.count()) ? first : page, "Plot or house numbers").fill("A-1 to A-3");
    await page.getByRole("group", { name: "Group 2" }).getByRole("button", { name: /Remove/ }).click();
    await field(page, "Size").fill("500");
    await field(page, "Price (NGN)").fill("15000000");
    await button(page, "Save 3 plots and go on").click();
    await expect(heading1(page, "One way to pay")).toBeVisible();
    await check();
    await page.getByText("Everything at once").filter(shown).first().click();
    await button(page, "Save and finish").click();
    await expect(page.getByRole("heading", { level: 1, name: / is ready$/ }).filter(shown)).toBeVisible();
    await check();
  });
  await s.step("Home with the checklist, all of it shown", "The same", async () => {
    await goHome(page);
    await button(card(page), "Show all").click();
    await check();
  });
  await owner.context.close();
});
