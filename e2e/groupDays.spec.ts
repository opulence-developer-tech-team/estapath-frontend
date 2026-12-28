import { expect, Page, test } from "@playwright/test";
import { greeting, SEEDED, signIn } from "./helpers";

// 17 Part B, slice 7b.6: an Owner plans a group day, buyers are added in one
// go, the seats count everyone, a full day refuses more, and a visit can leave
// the day. A rep sees only their own buyers and can't plan or change a day.

const TIMEZONE = "Africa/Lagos";
const lagosLocal = (daysAhead: number, hour: number) =>
  `${new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() + daysAhead * 86_400_000))}T${String(hour).padStart(2, "0")}:00`;

const enter = async (page: Page, who: string) => {
  await signIn(page, who);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Facebook" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

const planDay = async (page: Page, daysAhead: number, seats?: number) => {
  await page.goto("/inspections");
  await page.getByRole("link", { name: "Group days" }).click();
  await page.getByRole("link", { name: "Plan a group day" }).click();
  await page.getByLabel("Estate", { exact: true }).selectOption({ label: "Palm Grove Estate" });
  await page.getByLabel("Date and start time").fill(lagosLocal(daysAhead, 11));
  await page.getByLabel("Where to meet").fill("QA estate gate");
  // The team's names load after the form.
  await expect(page.getByLabel("Person in charge").getByRole("option")).not.toHaveCount(1);
  await page.getByLabel("Person in charge").selectOption({ index: 1 });
  if (seats) await page.getByLabel("Seats (optional)").fill(String(seats));
  await page.getByRole("button", { name: "Save group day" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Group day at Palm Grove Estate" })).toBeVisible();
  return new URL(page.url()).pathname;
};

const tick = async (page: Page, name: string) => {
  await page.getByLabel("Find a buyer").fill(name);
  await page.getByRole("checkbox", { name: new RegExp(name) }).check();
};

test("an Owner plans a day, adds buyers with those with them, and a full day refuses one more", async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page, SEEDED.owner);
  const run = Date.now();
  const [ada, bola, chidi] = ["Ada", "Bola", "Chidi"].map((name) => `${name} Day ${run}`);
  for (const name of [ada, bola, chidi]) await addBuyer(page, name);
  const day = await planDay(page, 3, 4);
  await expect(page.getByText("0 of 4 seats taken").filter({ visible: true })).toBeVisible();

  // Ticks are kept from one search to the next.
  await page.getByRole("link", { name: "Add buyers" }).click();
  await tick(page, ada);
  await tick(page, bola);
  const chosen = page.getByRole("region", { name: "Chosen: 2 buyers" });
  await chosen.getByRole("listitem").filter({ hasText: ada }).getByLabel("How many come with them?").selectOption("2");
  await page.getByRole("button", { name: "Add 2 buyers" }).click();
  await expect(page.getByText("2 of 2 added.").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("4 of 4 seats taken").filter({ visible: true })).toBeVisible();

  // Full: the next buyer is refused, and told why.
  await page.goto(`${day}/add`);
  await tick(page, chidi);
  await page.getByRole("button", { name: "Add 1 buyer" }).click();
  await expect(page.getByText("No seat left").filter({ visible: true })).toBeVisible();
  await expect(page.getByText("An Owner/Admin can raise the number of seats.").filter({ visible: true })).toBeVisible();

  // One fewer with Ada, Bola taken off: two seats free.
  await page.goto(day);
  await page.getByRole("button", { name: `Change ${ada}` }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("How many come with them?").selectOption("1");
  await sheet.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("3 of 4 seats taken").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: `Change ${bola}` }).click();
  await sheet.getByRole("button", { name: "Take off the list" }).click();
  await expect(page.getByText("2 of 4 seats taken").filter({ visible: true })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: bola })).toContainText("Taken off");

  // The Inspections page shows the day, not each buyer on it.
  await page.goto("/inspections");
  await expect(page.getByRole("region", { name: "Group days" }).getByRole("link").filter({ hasText: "2 people coming" }).first()).toBeVisible();
  await expect(page.getByRole("link").filter({ hasText: ada })).toHaveCount(0);
});

test("a buyer with another visit there: the choice is asked, and the visit can leave the day", async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page, SEEDED.owner);
  const name = `Moving Day ${Date.now()}`;
  await addBuyer(page, name);
  const buyer = new URL(page.url()).pathname;
  const inspections = page.getByRole("region", { name: "Inspections" });
  await inspections.getByRole("button", { name: "Book inspection" }).click();
  await inspections.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  await inspections.getByLabel("When").fill(lagosLocal(2, 10));
  await inspections.getByRole("button", { name: "Book", exact: true }).click();
  await expect(inspections.getByRole("listitem")).toHaveCount(1);

  const day = await planDay(page, 5);
  await page.goto(`${day}/add`);
  await tick(page, name);
  await page.getByRole("button", { name: "Add 1 buyer" }).click();
  await expect(page.getByText("Has another visit").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Add this buyer" }).click();
  await expect(page.getByText("Added: their visit was moved to this day").filter({ visible: true })).toBeVisible();

  // Still one visit on the buyer's page, now on the day.
  await page.goto(buyer);
  await expect(inspections.getByRole("listitem")).toHaveCount(1);
  await expect(inspections.getByRole("link", { name: "On a group day. Open the day" })).toHaveAttribute("href", day);

  // Changing its time takes the buyer off the day, after a question.
  page.once("dialog", (dialog) => dialog.accept());
  await inspections.getByRole("button", { name: "Change", exact: true }).click();
  await inspections.getByLabel("When").fill(lagosLocal(6, 9));
  await inspections.getByRole("button", { name: "Save change" }).click();
  await expect(inspections.getByRole("link", { name: "On a group day. Open the day" })).toHaveCount(0);
  await page.goto(day);
  await expect(page.getByText("0 people").filter({ visible: true })).toBeVisible();
});

test("a rep adds only their own buyers, and can't plan or change a day", async ({ page, browser }) => {
  test.setTimeout(120_000);
  await enter(page, SEEDED.owner);
  const owners = `Owners Buyer ${Date.now()}`;
  await addBuyer(page, owners);
  const day = await planDay(page, 4);
  await page.goto(`${day}/add`);
  await tick(page, owners);
  await page.getByRole("button", { name: "Add 1 buyer" }).click();
  await expect(page.getByText("1 of 1 added.").filter({ visible: true })).toBeVisible();

  const context = await browser.newContext();
  const rep = await context.newPage();
  await enter(rep, SEEDED.rep);
  const own = `Reps Buyer ${Date.now()}`;
  await addBuyer(rep, own);
  await rep.goto("/inspections/days");
  await expect(rep.getByRole("heading", { level: 1, name: "Group days" })).toBeVisible();
  await expect(rep.getByRole("link", { name: "Plan a group day" })).toHaveCount(0);
  await rep.goto(day);
  await expect(rep.getByText("1 person", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(rep.getByText(owners)).toHaveCount(0);
  await expect(rep.getByRole("button", { name: "Cancel the day" })).toHaveCount(0);
  await rep.getByRole("link", { name: "Add buyers" }).click();
  await tick(rep, own);
  await rep.getByRole("button", { name: "Add 1 buyer" }).click();
  await expect(rep.getByText("1 of 1 added.").filter({ visible: true })).toBeVisible();
  await rep.goto(day);
  await expect(rep.getByText("2 people", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(rep.getByText(own).filter({ visible: true })).toBeVisible();
  await context.close();

  // The Owner moves the day, then cancels it: every buyer's visit goes too.
  await page.goto(day);
  await page.getByRole("link", { name: "Change the day" }).click();
  await page.getByLabel("Where to meet").fill("QA second gate");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("QA second gate").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Cancel the day" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("2 buyers coming will be cancelled with it. They will need to be told.")).toBeVisible();
  await sheet.getByLabel("Why is it cancelled?").fill("Heavy rain");
  await sheet.getByRole("button", { name: "Cancel the day" }).click();
  await expect(page.getByText("Cancelled: Heavy rain").filter({ visible: true })).toBeVisible();
});
