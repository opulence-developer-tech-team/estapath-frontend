import { expect, test } from "@playwright/test";
import { dropReadsAtEnd, SEEDED } from "./helpers";

dropReadsAtEnd(test);

test("a platform admin signs in, sees organisations and system health", async ({ page }) => {
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("heading", { name: "Organisations" })).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();

  await page.getByRole("link", { name: "Health" }).click();
  await expect(page.getByRole("heading", { name: "System health" })).toBeVisible();
  await expect(page.getByText("up").first()).toBeVisible();
});

// P1-QA: only the newest 25 organisations were reachable. The API pages are
// tested in the backend; this checks the search a platform admin uses.
test("a platform admin finds an organisation by name", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();

  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill("second homes");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toHaveCount(0);

  await search.getByLabel("Search by company name").fill("No Such Company");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText('No organisations match "No Such Company".')).toBeVisible();
});

// P1-QA: on slow 3G the page's first (unfiltered) list arrived after the
// admin's search and replaced the results.
test("a search result isn't replaced by an older list that arrives late", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await page.getByLabel("Email").fill(SEEDED.platformAdmin);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Demo Estates Ltd")).toBeVisible();

  // The next unfiltered list is slow; the search right after it is not.
  await page.route("**/api/v1/platform-admin/organizations?page=1", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.reload();
  const search = page.getByRole("search");
  await search.getByLabel("Search by company name").fill("second homes");
  await search.getByRole("button", { name: "Search" }).click();
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await page.waitForTimeout(4000);
  await expect(page.getByText("Second Homes Ltd")).toBeVisible();
  await expect(page.getByText("Demo Estates Ltd")).toHaveCount(0);
});

test("an organisation user's session does not open the platform console", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(SEEDED.owner);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/platform-admin");
  await expect(page).toHaveURL(/\/platform-admin\/login/);
});

// The owner, 27 December 2026: support staff look, they don't change.
test("support staff see the organisations, with nothing to change them by", async ({ page }) => {
  const signedInAs = async (email: string) => {
    await page.goto("/platform-admin/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Demo Estates Ltd")).toBeVisible();
  };
  const changes = page.getByRole("button", { name: /^(Suspend|Reactivate|AI allowance|Create|Invite)/ });
  await signedInAs("support@example.com");
  await expect(changes).toHaveCount(0);
  await expect(page.getByLabel("Owner's email")).toHaveCount(0);
  await page.context().clearCookies();
  await signedInAs(SEEDED.platformAdmin);
  await expect(changes).not.toHaveCount(0);
});

// The Part 8.2 design shots, on a tablet: a long company name was broken
// inside a word, "Active" touched the next button, and the headings didn't
// stand over their columns.
for (const width of [800, 1024, 1280]) {
  test(`the organisations list has room for a long company name at ${width} px`, async ({ page }) => {
    const name = "Adebayo-Williams & Sons Property Development";
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/v1/platform-admin/organizations?*", async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      body.data.organizations = body.data.organizations.map((organization: object, index: number) => ({
        ...organization,
        name: index === 0 ? name : `Company ${index}`,
        status: index === 0 ? "suspended" : "active",
      }));
      await route.fulfill({ response, json: body });
    });
    await page.goto("/platform-admin/login");
    await page.getByLabel("Email").fill(SEEDED.platformAdmin);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
    await page.getByRole("button", { name: "Sign in" }).click();

    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row).toBeVisible();
    const seen = await row.evaluate((item, company) => {
      const title = [...item.querySelectorAll("p")].find((p) => p.textContent === company)!;
      const text = title.firstChild!;
      const brokenWords = company.split(" ").filter((word) => {
        const range = document.createRange();
        const start = company.indexOf(word);
        range.setStart(text, start);
        range.setEnd(text, start + word.length);
        // A hyphen is a fair place to break; the inside of a word isn't.
        return !word.includes("-") && range.getClientRects().length > 1;
      });
      const shown = (element: Element) => element.getClientRects().length > 0;
      const badge = [...item.querySelectorAll("span")].filter((s) => shown(s) && s.textContent === "Suspended").map((s) => s.getBoundingClientRect());
      const buttons = [...item.querySelectorAll("button")].map((b) => b.getBoundingClientRect());
      const touching = badge.some((a) => buttons.some((b) => a.left < b.right && b.left < a.right + 4 && a.top < b.bottom && b.top < a.bottom));
      const header = item.parentElement!.previousElementSibling!;
      const market = header.children[1];
      const headingOff = shown(market) ? Math.abs(market.getBoundingClientRect().left - item.querySelector("dd")!.getBoundingClientRect().left) : 0;
      return { brokenWords, badges: badge.length > 0, touching, headingOff: Math.round(headingOff) };
    }, name);
    expect(seen).toEqual({ brokenWords: [], badges: true, touching: false, headingOff: 0 });
  });
}
