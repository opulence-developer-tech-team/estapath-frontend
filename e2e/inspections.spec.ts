import { expect, Page, test } from "@playwright/test";
import { SEEDED, signIn, greeting } from "./helpers";

// P3-S5 (Q37): a rep books an inspection on a phone; the buyer moves to
// Inspection scheduled; it shows on the Inspections page; completing it with
// an outcome moves the buyer to Inspection completed and sets the follow-up.

const card = (page: Page, title: string) => page.getByRole("region", { name: title });
const TIMEZONE = "Africa/Lagos";

// A datetime-local value for a day from now at a set hour, in Lagos time.
const lagosLocal = (daysAhead: number, hour: number) => {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000)
  );
  return `${day}T${String(hour).padStart(2, "0")}:00`;
};

const addBuyer = async (page: Page, name: string) => {
  await page.goto("/buyers/new");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Phone number").fill(`0803${String(Date.now()).slice(-7)}`);
  await page.getByLabel("Where did they come from?").selectOption({ label: "Facebook" });
  await page.getByRole("button", { name: "Add buyer" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
};

const bookInspection = async (page: Page, daysAhead: number) => {
  const inspections = card(page, "Inspections");
  await inspections.getByRole("button", { name: "Book inspection" }).click();
  await inspections.getByLabel("Estate").selectOption({ label: "Palm Grove Estate" });
  await inspections.getByLabel("Kind").selectOption({ label: "Site visit" });
  await inspections.getByLabel("When").fill(lagosLocal(daysAhead, 10));
  await inspections.getByRole("button", { name: "Book", exact: true }).click();
  return inspections;
};

test("a rep books a site visit, sees it under Tomorrow, then completes it with an outcome", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  const name = `Visit Buyer ${Date.now()}`;
  await addBuyer(page, name);

  const inspections = await bookInspection(page, 1);
  const row = inspections.getByRole("list", { name: "Inspections" }).getByRole("listitem").first();
  await expect(row).toContainText("Site visit");
  await expect(row).toContainText("Palm Grove Estate");
  await expect(row).toContainText("Booked");
  await expect(page.locator("header").getByText("Inspection scheduled", { exact: true }).filter({ visible: true })).toBeVisible();
  const timeline = card(page, "Timeline");
  await expect(timeline.getByText("Site visit booked at Palm Grove Estate")).toBeVisible();
  await expect(timeline.getByText("Moved from Enquiry to Inspection scheduled")).toBeVisible();

  // The Inspections page lists it under Tomorrow.
  await page.goto("/inspections");
  await expect(page.getByRole("heading", { level: 1, name: "Inspections" })).toBeVisible();
  const tomorrow = page.getByRole("list", { name: "Tomorrow" });
  await expect(tomorrow.getByText(name)).toBeVisible();
  await tomorrow.getByRole("link").filter({ hasText: name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();

  // Completed, with how it went and a follow-up.
  const visit = card(page, "Inspections").getByRole("listitem").first();
  await visit.getByRole("button", { name: "Completed" }).click();
  const outcome = visit.getByRole("form", { name: "How did it go?" });
  await outcome.getByLabel("Interest").selectOption({ label: "Very interested" });
  await outcome.getByLabel("Concerns raised (optional)").fill("Road access\nDrainage");
  await outcome.getByLabel("Notes (optional)").fill("Liked the corner plots");
  await outcome.getByLabel("Follow-up (optional)").fill("Send payment plan");
  await outcome.getByLabel("Follow-up date").fill(lagosLocal(3, 11));
  await outcome.getByRole("button", { name: "Save outcome" }).click();

  await expect(visit).toContainText("Completed");
  await expect(visit).toContainText("Interest: Very interested");
  await expect(visit).toContainText("Concerns: Road access, Drainage");
  await expect(page.locator("header").getByText("Inspection completed", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(card(page, "Next action").getByLabel("Next action")).toHaveValue("Send payment plan");
  await expect(timeline.getByText("Inspection: completed")).toBeVisible();
});

test("a no-show leaves the stage; a cancellation needs a reason; a booking can be changed", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await addBuyer(page, `Changing Buyer ${Date.now()}`);
  const inspections = await bookInspection(page, 2);
  const visit = inspections.getByRole("listitem").first();
  await expect(visit).toContainText("Booked");

  // Change: a video tour instead.
  await visit.getByRole("button", { name: "Change" }).click();
  await visit.getByLabel("Kind").selectOption({ label: "Video tour" });
  await visit.getByRole("button", { name: "Save change" }).click();
  await expect(visit).toContainText("Video tour");

  // Cancel: needs a reason.
  await visit.getByRole("button", { name: "Cancel it" }).click();
  await visit.getByRole("button", { name: "Cancel inspection" }).click();
  await expect(visit.getByRole("alert")).toContainText("Please say why the inspection was cancelled.");
  await visit.getByLabel("Why was it cancelled?").fill("Buyer travelling");
  await visit.getByRole("button", { name: "Cancel inspection" }).click();
  await expect(visit).toContainText("Cancelled: Buyer travelling");

  // A second booking, then a no-show: the stage stays.
  await bookInspection(page, 3);
  const second = card(page, "Inspections").getByRole("listitem").filter({ hasText: "Booked" }).first();
  page.once("dialog", (dialog) => dialog.accept());
  await second.getByRole("button", { name: "No-show" }).click();
  await expect(card(page, "Inspections").getByText("No-show", { exact: true })).toBeVisible();
  await expect(page.locator("header").getByText("Inspection scheduled", { exact: true }).filter({ visible: true })).toBeVisible();
});

// 5d slice 4: a follow-up typed without a date was dropped without a word
// when the outcome was saved. Now the form asks for the date first.
test("a follow-up without its date is not dropped: the form asks for the date", async ({ page }) => {
  test.setTimeout(90_000);
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await addBuyer(page, `Follow-up Buyer ${Date.now()}`);
  const inspections = await bookInspection(page, 1);
  const visit = inspections.getByRole("listitem").first();
  await visit.getByRole("button", { name: "Completed" }).click();
  const outcome = visit.getByRole("form", { name: "How did it go?" });
  await outcome.getByLabel("Follow-up (optional)").fill("Send payment plan");
  await outcome.getByRole("button", { name: "Save outcome" }).click();
  await expect(outcome.getByRole("alert")).toContainText("Choose the follow-up date, or clear the follow-up.");
  await expect(visit).toContainText("Booked");
  await outcome.getByLabel("Follow-up date").fill(lagosLocal(3, 11));
  await outcome.getByRole("button", { name: "Save outcome" }).click();
  await expect(visit).toContainText("Completed");
  await expect(card(page, "Next action").getByLabel("Next action")).toHaveValue("Send payment plan");
});

// 5d slice 4 (13 §8): Fill in with AI on a phone. The rep types a note; the
// form is filled in and marked; units are matched in this estate; the rep
// checks it, adds the date and saves. The note is kept as typed, without its
// account number (decision 2.1, final fixes: the form says so under the note).
test("a rep fills in the outcome with AI from a note, checks it and saves", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, SEEDED.rep);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
  await addBuyer(page, `Note Buyer ${Date.now()}`);
  const inspections = await bookInspection(page, 1);
  const visit = inspections.getByRole("listitem").first();
  await visit.getByRole("button", { name: "Completed" }).click();
  const outcome = visit.getByRole("form", { name: "How did it go?" });

  // Nothing typed yet: it says what to do.
  await outcome.getByRole("button", { name: "Fill in with AI" }).click();
  await expect(outcome.getByRole("alert")).toContainText("Type a short note first.");

  const note = "came with his wife, liked plot A-4 and plot 999, worried about the road, call him next week. Account 0123456789";
  await expect(outcome.getByText("What happened, in your own words. Account, card, BVN and NIN numbers are removed when you save.")).toBeVisible();
  await outcome.getByLabel("Your note (optional)").fill(note);
  await outcome.getByRole("button", { name: "Fill in with AI" }).click();
  await expect(outcome.getByRole("status")).toContainText("Estapath AI filled in the form from your note. Check each field before you save.");
  await expect(outcome.getByRole("status")).toContainText("Not found in this estate: plot 999");
  await expect(outcome.getByLabel("Interest")).toHaveValue("medium");
  await expect(outcome.getByLabel("Concerns raised (optional)")).toHaveValue("road");
  await expect(outcome.getByRole("checkbox", { name: "A-4" })).toBeChecked();
  await expect(outcome.getByLabel("Follow-up (optional)")).toHaveValue("Call the buyer to follow up on the inspection");
  await expect(outcome.getByText("Filled in by AI — check it").first()).toBeVisible();
  // The model only ever saw the note with the account number removed.
  await expect(outcome.getByLabel("Notes (optional)")).not.toHaveValue(/0123456789/);
  await expect(outcome.getByLabel("Notes (optional)")).toHaveValue(/Not found in this estate: plot 999\.$/);

  // The AI gave no date: the rep adds it, and saves.
  await outcome.getByRole("button", { name: "Save outcome" }).click();
  await expect(outcome.getByRole("alert")).toContainText("Choose the follow-up date, or clear the follow-up.");
  await outcome.getByLabel("Follow-up date").fill(lagosLocal(4, 9));
  await outcome.getByRole("button", { name: "Save outcome" }).click();

  await expect(visit).toContainText("Completed");
  await expect(visit).toContainText("Interest: Interested");
  await expect(visit).toContainText("Concerns: road");
  await expect(visit).toContainText("Your note");
  await expect(visit).toContainText(note.replace("0123456789", "[number removed]"));
  await expect(visit).not.toContainText("0123456789");
  await expect(visit).toContainText("Filled in with Estapath AI from the rep's note");
  await expect(page.locator("header").getByText("Inspection completed", { exact: true }).filter({ visible: true })).toBeVisible();
  await expect(card(page, "Next action").getByLabel("Next action")).toHaveValue("Call the buyer to follow up on the inspection");
});
