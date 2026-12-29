import { expect, Page, test } from "@playwright/test";
import { dropReadsAtEnd, SEEDED, signIn, greeting, openMenu } from "./helpers";

dropReadsAtEnd(test);

// Phase 5a: Estapath AI on a phone, against the fake AI provider.

const signedIn = async (page: Page, email: string) => {
  await signIn(page, email);
  await expect(page.getByRole("heading", { level: 1, name: greeting() })).toBeVisible();
};

const openEstateAi = async (page: Page, estate: string) => {
  await openMenu(page, "Estates");
  await page.getByRole("list", { name: "Estates" }).getByRole("link", { name: new RegExp(estate) }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: estate })).toBeVisible();
  await page.getByRole("link", { name: "Estapath AI", exact: true }).click();
  await expect(page.getByRole("switch", { name: "Estapath AI for this estate" })).toBeVisible();
};

test("an estate with missing information can't switch the AI on, and each missing item links to its section", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  await openEstateAi(page, "Palm Grove Estate");

  const toggle = page.getByRole("switch", { name: "Estapath AI for this estate" });
  await expect(toggle).toBeDisabled();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText(/AI not active: \d+ items? missing/).first()).toBeVisible();
  const checklist = page.getByRole("list", { name: "What Estapath AI needs" });
  await expect(checklist.getByText("Missing").first()).toBeVisible();

  await checklist.getByRole("link", { name: /^Add what's included/i }).click();
  await expect(page).toHaveURL(/\/information\?edit=included/);
  // The editor opens with that section's first field focused.
  await expect(page.locator("#info-edit-included :focus")).toHaveCount(1);
});

test("an owner switches the AI on, gets suggestions, accepts, edits and rejects them, and sees the run in AI usage", async ({ page }) => {
  await signedIn(page, SEEDED.owner);
  await openEstateAi(page, "Cedar Court");

  const toggle = page.getByRole("switch", { name: "Estapath AI for this estate" });
  await expect(toggle).toBeEnabled();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText("AI ready", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Suggest buyer questions" }).click();
  const pending = page.getByRole("list", { name: "Suggestions to decide" });
  await expect(pending.getByRole("listitem")).toHaveCount(3);
  await expect(pending.getByText("Suggested by Estapath AI").first()).toBeVisible();

  await pending.getByRole("listitem").filter({ hasText: "service charge" }).getByRole("button", { name: "Accept" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Added to the draft" })).toBeVisible();
  await expect(pending.getByRole("listitem")).toHaveCount(2);

  // While editing, the question is in the field, not in the card's text.
  await pending.getByRole("listitem").filter({ hasText: "weekday" }).getByRole("button", { name: "Edit" }).click();
  await expect(pending.getByLabel("Question")).toHaveValue(/weekday/);
  await pending.getByLabel("Question").fill("Can I inspect the estate on a weekday?");
  // This accept reaches the server late (11 December walkthrough): the card
  // leaves at once, and the draft opened straight after must still have it.
  await page.route("**/ai/suggestions/*/accept", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    await route.continue().catch(() => undefined);
  });
  await pending.getByRole("button", { name: "Save and accept" }).click();
  await expect(pending.getByRole("listitem")).toHaveCount(1);

  await pending.getByRole("listitem").getByRole("button", { name: "Reject" }).click();
  await expect(page.getByText("No suggestions waiting. Ask Estapath AI for some.")).toBeVisible();

  // The accepted questions wait in the draft, unanswered.
  await page.getByRole("link", { name: "Answer in property information" }).click();
  await expect(page.getByText("Draft").first()).toBeVisible();
  await page.getByRole("button", { name: "Continue editing" }).first().click();
  const asked = page.getByLabel("Question", { exact: true });
  await expect.poll(() => asked.evaluateAll((inputs) => inputs.map((input) => (input as HTMLInputElement).value))).toContain("Can I inspect the estate on a weekday?");
  await page.getByRole("button", { name: "Cancel", exact: true }).first().click();
  await page.unrouteAll({ behavior: "ignoreErrors" });

  await page.goto("/settings/ai-usage");
  await expect(page.getByRole("heading", { level: 1, name: "AI usage" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Share of this month's allowance used" })).toBeVisible();
  await expect(page.getByText("of USD 25.00")).toBeVisible();
  const runs = page.getByRole("list", { name: "Latest runs" });
  await expect(runs.getByText("Suggest buyer questions · Cedar Court").first()).toBeVisible();
  await expect(runs.getByText("Done").first()).toBeVisible();

  // Back off, so the seeded estate is as it was.
  await page.goto("/estates");
  await openEstateAi(page, "Cedar Court");
  await page.getByRole("switch", { name: "Estapath AI for this estate" }).click();
  await expect(page.getByRole("switch", { name: "Estapath AI for this estate" })).toHaveAttribute("aria-checked", "false");
});

// 11 December walkthrough: the API waits up to 30 s for the model, but the
// browser gave up after 15 s and showed a connection error while the AI
// finished (and was paid for) behind it.
test("suggestions that take 20 seconds to come back are still shown", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  await openEstateAi(page, "Cedar Court");
  const toggle = page.getByRole("switch", { name: "Estapath AI for this estate" });
  if ((await toggle.getAttribute("aria-checked")) !== "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  const pending = page.getByRole("list", { name: "Suggestions to decide" });
  // Anything an earlier run left waiting is rejected first.
  while ((await pending.getByRole("listitem").count()) > 0) {
    const before = await pending.getByRole("listitem").count();
    await pending.getByRole("listitem").first().getByRole("button", { name: "Reject" }).click();
    await expect(pending.getByRole("listitem")).toHaveCount(before - 1);
  }

  await page.route("**/suggest-questions", async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => setTimeout(resolve, 20_000));
    await route.fulfill({ response }).catch(() => undefined);
  });
  await page.getByRole("button", { name: "Suggest buyer questions" }).click();
  await expect(pending.getByRole("listitem")).toHaveCount(3, { timeout: 40_000 });
  await page.unrouteAll({ behavior: "ignoreErrors" });

  // Back as it was: nothing accepted, the AI off.
  for (let left = 3; left > 0; left--) {
    await pending.getByRole("listitem").first().getByRole("button", { name: "Reject" }).click();
    await expect(pending.getByRole("listitem")).toHaveCount(left - 1);
  }
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});

// 24 December (seen twice in full e2e runs): rejecting quickly, a list read
// made after the first reject answered after the second, and put the
// second suggestion back on screen; the next tap rejected it again and the
// last suggestion was never rejected.
test("a suggestion rejected while the list is being read again does not come back", async ({ page }) => {
  test.setTimeout(120_000);
  await signedIn(page, SEEDED.owner);
  await openEstateAi(page, "Cedar Court");
  const toggle = page.getByRole("switch", { name: "Estapath AI for this estate" });
  if ((await toggle.getAttribute("aria-checked")) !== "true") await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  const pending = page.getByRole("list", { name: "Suggestions to decide" });
  while ((await pending.getByRole("listitem").count()) > 0) {
    const before = await pending.getByRole("listitem").count();
    await pending.getByRole("listitem").first().getByRole("button", { name: "Reject" }).click();
    await expect(pending.getByRole("listitem")).toHaveCount(before - 1);
  }
  await page.getByRole("button", { name: "Suggest buyer questions" }).click();
  await expect(pending.getByRole("listitem")).toHaveCount(3, { timeout: 40_000 });

  // The next read of the waiting list answers two seconds late.
  let held = false;
  await page.route(
    (url) => url.pathname.endsWith("/ai/suggestions") && url.searchParams.get("status") === "pending",
    async (route) => {
      if (held) return route.continue();
      held = true;
      const response = await route.fetch();
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      await route.fulfill({ response }).catch(() => undefined);
    }
  );
  const rejected: string[] = [];
  for (const left of [2, 1]) {
    const first = pending.getByRole("listitem").first();
    rejected.push((await first.textContent())!);
    const answered = page.waitForResponse((res) => res.url().includes("/reject"));
    await first.getByRole("button", { name: "Reject" }).click();
    await answered;
    await expect(pending.getByRole("listitem")).toHaveCount(left);
  }
  // The late answer has come and gone: the rejected ones stay off the list.
  await page.waitForTimeout(3_000);
  await expect(pending.getByRole("listitem")).toHaveCount(1);
  for (const text of rejected) await expect(pending.getByRole("listitem").filter({ hasText: text })).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" });

  await pending.getByRole("listitem").first().getByRole("button", { name: "Reject" }).click();
  await expect(pending.getByRole("listitem")).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
});

test("a rep sees the AI's state but can't change it or open AI usage", async ({ page }) => {
  await signedIn(page, SEEDED.rep);
  await openEstateAi(page, "Cedar Court");
  await expect(page.getByRole("switch", { name: "Estapath AI for this estate" })).toBeDisabled();
  await expect(page.getByText("Only an Owner or Admin can switch Estapath AI on or off.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Suggest buyer questions" })).toHaveCount(0);

  await page.goto("/settings/ai-usage");
  await expect(page.getByRole("meter")).toHaveCount(0);
  await expect(page.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
});

test("a platform admin sees AI spend against the cap and changes a company's allowance", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();

  const row = page.getByRole("listitem").filter({ hasText: "Second Homes Ltd" });
  await expect(row.getByText("of USD 25.00")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept("30"));
  await row.getByRole("button", { name: "AI allowance" }).click();
  await expect(page.getByText("AI allowance set to USD 30.00 a month.")).toBeVisible();
  await expect(row.getByText("of USD 30.00")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept("25"));
  await row.getByRole("button", { name: "AI allowance" }).click();
  await expect(row.getByText("of USD 25.00")).toBeVisible();

  await page.getByRole("link", { name: "Health" }).click();
  await expect(page.getByRole("heading", { name: "Estapath AI spend this month" })).toBeVisible();
  await expect(page.getByRole("meter", { name: "Share of this month's platform cap used" })).toBeVisible();
  await expect(page.getByText("Provider: fake")).toBeVisible();
});
