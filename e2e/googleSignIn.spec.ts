import { expect, Page, test } from "@playwright/test";
import { E2E } from "../playwright.config";
import { COMPANY_PASSWORD, newCompany, post } from "./company";
import { dropReadsAtEnd, latestEmail, SEEDED, uniqueEmail } from "./helpers";

dropReadsAtEnd(test);

// Doc 19 §D, with THE TEST GOOGLE SERVICE (estapath-backend/tests/helpers/
// googleTestService.ts): it stands in for Google and is never Google.
const TEST_GOOGLE = "http://localhost:4300";

const signInWithGoogle = (page: Page) => page.getByRole("button", { name: "Sign in with Google" });

// From a page with the button to the test service, and back as this person.
const through = async (page: Page, person: { email: string; firstName?: string; lastName?: string; unconfirmed?: boolean }, button = signInWithGoogle(page)) => {
  await button.click();
  await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
  expect(page.url().startsWith(TEST_GOOGLE)).toBe(true);
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  if (person.firstName) await page.getByLabel("First name").fill(person.firstName);
  if (person.lastName) await page.getByLabel("Last name").fill(person.lastName);
  if (person.unconfirmed) await page.getByLabel("This email isn't confirmed").check();
  await page.getByRole("button", { name: "Continue" }).click();
};

// Nothing after the address, ever (correction 3).
const expectFinishingPage = async (page: Page) => {
  await expect(page).toHaveURL(`${E2E.appUrl}/google`);
};

// The speed check of 2 January 2027: Google's G was asked for at the very
// start, beside the scripts, and made both pages usable half a second later
// on slow 3G.
for (const path of ["/sign-in", "/sign-up"]) {
  test(`Google's G doesn't get in the way of the scripts on ${path}`, async ({ page, request }) => {
    const response = await request.get(path);
    const early = `${response.headers()["link"] ?? ""} ${((await response.text()).match(/<link[^>]+rel="preload"[^>]*>/g) ?? []).join(" ")}`;
    expect(early).not.toContain("google-g");
    await page.goto(path);
    const shown = page.locator('img[src*="google-g"]');
    await expect(shown).toBeVisible();
    await expect.poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(80);
  });
}

test("sign-in and sign-up offer Google, and ask nobody but us for anything", async ({ page }) => {
  const others: string[] = [];
  page.on("request", (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol.startsWith("http") && ![E2E.appUrl, E2E.apiUrl].includes(origin)) others.push(request.url());
  });
  const problems: string[] = [];
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));

  for (const [address, name] of [["/sign-in", "Sign in with Google"], ["/sign-up", "Sign up with Google"]]) {
    await page.goto(address);
    const button = page.getByRole("button", { name });
    await expect(button).toBeEnabled();
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    // The official G, really loaded.
    expect(await button.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(80);
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.fonts.check('500 16px "GoogleSans-Button"', "Sign"))).toBe(true);
  }
  expect(others).toEqual([]);
  expect(problems).toEqual([]);
});

test("a sales rep is told Google is for Owners, with their email filled in and never in an address", async ({ page }) => {
  const addresses: string[] = [];
  page.on("framenavigated", (frame) => addresses.push(frame.url()));
  await page.goto("/sign-in");
  await through(page, { email: SEEDED.rep });

  await expectFinishingPage(page);
  await expect(page.getByText("Google is for Owners and Admins. Sign in with your email and password.")).toBeVisible();
  await expect(page.getByTestId("sign-in-email")).toHaveText(SEEDED.rep);
  // The test service's own page isn't ours to check.
  expect(addresses.filter((address) => address.startsWith(E2E.appUrl) && /@|%40|email|reason/i.test(address))).toEqual([]);
  // Nor in anything the browser keeps.
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + document.cookie)).not.toContain(SEEDED.rep);

  await page.getByLabel("Password", { exact: true }).fill(SEEDED.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/today/);
});

test("saying no at Google comes back to the form, and the button works again", async ({ page }) => {
  await page.goto("/sign-in");
  await signInWithGoogle(page).click();
  await page.getByRole("button", { name: "No, go back" }).click();
  await expectFinishingPage(page);
  await expect(page.getByText("You didn't finish with Google. Try again, or use your email.")).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();

  await through(page, { email: SEEDED.rep });
  await expect(page.getByText("Google is for Owners and Admins.", { exact: false }).first()).toBeVisible();
});

test("an email Google hasn't confirmed reads the same with and without an account", async ({ page }) => {
  for (const email of [SEEDED.owner, uniqueEmail("nobody")]) {
    await page.goto("/sign-in");
    await through(page, { email, unconfirmed: true });
    await expectFinishingPage(page);
    await expect(page.getByText("Google hasn't confirmed this email yet. Confirm it with Google, or use your email and password here.")).toBeVisible();
    await expect(page.getByText(email)).toHaveCount(0);
  }
});

test("Back from Google's page leaves a button that works", async ({ page }) => {
  await page.goto("/sign-in");
  await signInWithGoogle(page).click();
  await expect(page.getByRole("heading", { name: "Test Google service" })).toBeVisible();
  await page.goBack();
  await expect(signInWithGoogle(page)).toBeEnabled();
});

test("the finishing page opened by itself says to start again", async ({ page }) => {
  await page.goto("/google");
  await expect(page.getByText("Start again from this browser.")).toBeVisible();
  await expect(signInWithGoogle(page)).toBeEnabled();
});

test("inside another app's browser there is a sentence, not a button", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: E2E.appUrl, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0" });
  const page = await context.newPage();
  await page.goto("/sign-in");
  await expect(page.getByText("To use Google, open this page in Chrome or Safari.")).toBeVisible();
  await expect(signInWithGoogle(page)).toHaveCount(0);
  await expect(page.getByLabel("Email")).toBeVisible();
  await context.close();
});

test("the staff console's sign-in has no Google button", async ({ page }) => {
  await page.goto("/platform-admin/login");
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByText("Google")).toHaveCount(0);
});

// ── Finishing (rows 1, 2, 3, 8, 9 and 10) ──

const signOutHere = (page: Page) => page.context().clearCookies();
const createCompany = async (page: Page, name: string) => {
  await page.getByLabel("Company name").fill(name);
  await page.getByRole("button", { name: "Create my company" }).click();
};
const googleSection = (page: Page) => page.getByRole("region", { name: "Sign in with Google" });

test("row 1, then 3: a new person gives their company's name and is in; the next time Google is enough", async ({ page }) => {
  const email = uniqueEmail("google.new");
  await page.goto("/sign-up");
  await through(page, { email, firstName: "Ada", lastName: "Obi" }, page.getByRole("button", { name: "Sign up with Google" }));

  await expectFinishingPage(page);
  await expect(page.getByRole("heading", { name: "One thing Google can't tell us" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Prices in NGN, Africa/Lagos time.")).toBeVisible();
  // Google gave both names, so neither is asked for.
  await expect(page.getByLabel("First name")).toHaveCount(0);
  await expect(page.getByLabel("Last name")).toHaveCount(0);
  await createCompany(page, "Google Gardens");
  await expect(page).toHaveURL(/\/setup/);

  await signOutHere(page);
  await page.goto("/sign-in");
  await through(page, { email, firstName: "Ada", lastName: "Obi" });
  await expect(page).toHaveURL(/\/dashboard/);
});

test("one name from Google: only the last name is asked for, and the currency can be changed", async ({ page }) => {
  await page.goto("/sign-in");
  await through(page, { email: uniqueEmail("google.one"), firstName: "Ngozi" });
  await expect(page.getByRole("heading", { name: "What Google can't tell us" })).toBeVisible();
  await expect(page.getByText("Your name, your company and its country. Then you're in.")).toBeVisible();
  await expect(page.getByLabel("Last name")).toBeVisible();
  await expect(page.getByLabel("First name")).toHaveCount(0);

  await page.getByRole("button", { name: "Change the currency and time zone" }).click();
  await expect(page.getByLabel("Currency")).toHaveValue("NGN");
  await page.getByLabel("Currency").fill("usd");
  await createCompany(page, "Ngozi Estates");
  await expect(page.getByText("Last name is required.")).toBeVisible();

  await page.getByLabel("Last name").fill("Eze");
  await createCompany(page, "Ngozi Estates");
  await expect(page).toHaveURL(/\/setup/);
  const me = await (await page.request.get(`${E2E.apiUrl}/api/v1/auth/me`)).json();
  expect(me.data.user).toMatchObject({ firstName: "Ngozi", lastName: "Eze" });
  expect(me.data.organization.currency).toBe("USD");
});

test("the answer to finishing is lost: Try again signs in, with one company", async ({ page }) => {
  const email = uniqueEmail("google.lost");
  await page.goto("/sign-in");
  await through(page, { email, firstName: "Ada", lastName: "Obi" });
  let lost = 0;
  await page.route("**/api/v1/auth/google/finish", async (route) => {
    if (lost++) return route.continue();
    await route.fetch();
    await route.abort("connectionreset");
  });
  await createCompany(page, "Lost Answer Homes");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page).toHaveURL(/\/setup/);
  expect(lost).toBe(2);
  const me = await (await page.request.get(`${E2E.apiUrl}/api/v1/auth/me`)).json();
  expect(me.data.organization.name).toBe("Lost Answer Homes");
});

test("row 2: an Owner with a password gives it once, lands on the page they asked for, and Google opens it after that", async ({ page }) => {
  const email = await newCompany(page, "Joined Homes");
  await signOutHere(page);
  await page.goto("/sign-in?redirectTo=%2Fbuyers");
  await through(page, { email });
  await expectFinishingPage(page);
  await expect(page.getByText("You already have an Estapath account. Sign in with your password once; after that, Google opens it.")).toBeVisible();
  await expect(page.getByTestId("sign-in-email")).toHaveText(email);

  await page.getByLabel("Password", { exact: true }).fill("N0t!TheOne");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("That password is incorrect.")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(COMPANY_PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/buyers/);

  await signOutHere(page);
  await page.goto("/sign-in");
  await through(page, { email });
  await expect(page).toHaveURL(/\/dashboard/);
});

test("row 8: an invited person is told what their own company costs them before they choose it", async ({ page, browser }) => {
  const email = uniqueEmail("google.invited");
  await newCompany(page, "Inviting Homes");
  await post(page, "/invitations", { email, role: "sales_rep" });
  const { link } = await latestEmail(page.request, email);

  const context = await browser.newContext({ baseURL: E2E.appUrl });
  const theirs = await context.newPage();
  await theirs.goto("/sign-in");
  await through(theirs, { email, firstName: "Kemi", lastName: "Ade" });
  await expect(theirs.getByText("You have an invitation to join Inviting Homes. Open the link in that email.")).toBeVisible();
  await expect(theirs.getByText("You won't be able to use the invitation after that: one email has one account.")).toBeVisible();
  await theirs.getByRole("button", { name: "Create my own company instead" }).click();
  await createCompany(theirs, "Kemi Homes");
  await expect(theirs).toHaveURL(/\/setup/);

  await signOutHere(theirs);
  await theirs.goto(new URL(link!).pathname + new URL(link!).search);
  await expect(theirs.getByText("This email already has its own Estapath account, so the invitation can't be used. Ask Inviting Homes to invite another email.")).toBeVisible();
  await context.close();
});

test("row 9: a sign-up nobody finished gives way to the person who owns the email", async ({ page }) => {
  const email = uniqueEmail("google.unfinished");
  await post(page, "/auth/sign-up", { organizationName: "Somebody Else", country: "NG", currency: "NGN", timezone: "Africa/Lagos", firstName: "Not", lastName: "Them", email, password: COMPANY_PASSWORD, confirmPassword: COMPANY_PASSWORD });
  await page.goto("/sign-in");
  await through(page, { email, firstName: "Ada", lastName: "Obi" });
  await createCompany(page, "The Real One");
  await expect(page).toHaveURL(/\/setup/);
});

test("what changed while finishing is read again", async ({ page, browser }) => {
  const email = uniqueEmail("google.changed");
  await page.goto("/sign-in");
  await through(page, { email, firstName: "Ada", lastName: "Obi" });
  await expect(page.getByRole("heading", { name: "One thing Google can't tell us" })).toBeVisible();

  // The same email signs up and is verified in another browser.
  const context = await browser.newContext({ baseURL: E2E.appUrl });
  const elsewhere = await context.newPage();
  await post(elsewhere, "/auth/sign-up", { organizationName: "Elsewhere", country: "NG", currency: "NGN", timezone: "Africa/Lagos", firstName: "Ada", lastName: "Obi", email, password: COMPANY_PASSWORD, confirmPassword: COMPANY_PASSWORD });
  await post(elsewhere, "/auth/verify-email", { email, otp: (await latestEmail(elsewhere.request, email)).code });
  await context.close();

  await createCompany(page, "Too Late");
  await expect(page.getByText("You already have an Estapath account.", { exact: false })).toBeVisible();
  await expect(page.getByTestId("sign-in-email")).toHaveText(email);
});

test("row 10b: Settings joins a Google account and takes it off, with the password each time", async ({ page }) => {
  await newCompany(page, "Settings Homes");
  const other = uniqueEmail("google.other");
  await page.goto("/settings/security");
  await googleSection(page).getByRole("button", { name: "Join a Google account" }).click();
  await page.getByLabel("Your password").fill("N0t!TheOne");
  await page.getByRole("button", { name: "Go on" }).click();
  await expect(page.getByText("That password is incorrect.")).toBeVisible();
  await page.getByLabel("Your password").fill(COMPANY_PASSWORD);
  await through(page, { email: other }, page.getByRole("button", { name: "Go on" }));
  await expect(page).toHaveURL(/\/settings\/security/);
  await expect(googleSection(page).getByText(other)).toBeVisible();

  await googleSection(page).getByRole("button", { name: "Take Google off" }).click();
  await page.getByLabel("Your password").fill(COMPANY_PASSWORD);
  await googleSection(page).getByRole("button", { name: "Take Google off" }).click();
  await expect(page.getByText("Google is off, and your other devices are signed out.")).toBeVisible();
  await expect(googleSection(page).getByText(other)).toHaveCount(0);

  await page.goto("/settings/activity");
  await expect(page.getByText("Joined Google to their account").first()).toBeVisible();
  await expect(page.getByText("Took Google off their account").first()).toBeVisible();
});

test("a Google account that opens another Estapath account can't be joined, and Settings is one tap back", async ({ page }) => {
  const taken = uniqueEmail("google.taken");
  await page.goto("/sign-in");
  await through(page, { email: taken, firstName: "Ada", lastName: "Obi" });
  await createCompany(page, "First Homes");
  await expect(page).toHaveURL(/\/setup/);
  await signOutHere(page);

  await newCompany(page, "Second Homes");
  await page.goto("/settings/security");
  await googleSection(page).getByRole("button", { name: "Join a Google account" }).click();
  await page.getByLabel("Your password").fill(COMPANY_PASSWORD);
  await through(page, { email: taken }, page.getByRole("button", { name: "Go on" }));
  await expect(page.getByText("This Google account already opens another Estapath account.")).toBeVisible();
  await page.getByRole("link", { name: "Back to Settings" }).click();
  await expect(googleSection(page).getByRole("button", { name: "Join a Google account" })).toBeVisible();
});

test("somebody who came by Google sets a first password with an emailed code, and stays signed in", async ({ page }) => {
  const email = uniqueEmail("google.password");
  await page.goto("/sign-in");
  await through(page, { email, firstName: "Ada", lastName: "Obi" });
  await createCompany(page, "No Password Homes");
  await expect(page).toHaveURL(/\/setup/);

  await page.goto("/settings/security");
  // Without a password, taking Google off would lock them out.
  await expect(page.getByText("To take it off, set a password first, so you can still get in.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Take Google off" })).toHaveCount(0);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByText(`We sent a 6-digit code to ${email}.`)).toBeVisible();
  await page.getByLabel("Code", { exact: true }).fill((await latestEmail(page.request, email)).code!);
  await page.getByLabel("New password", { exact: true }).fill(COMPANY_PASSWORD);
  await page.getByLabel(/Confirm/).fill(COMPANY_PASSWORD);
  await page.getByRole("button", { name: "Set password" }).click();
  await expect(page.getByText("Password set. You can sign in with it from now on.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Take Google off" })).toBeVisible();
});

test("a sales rep's Security page has nothing about Google", async ({ page }) => {
  await post(page, "/auth/login", { email: SEEDED.rep, password: SEEDED.password });
  await page.goto("/settings/security");
  await expect(page.getByRole("heading", { name: "Sign out everywhere" })).toBeVisible();
  await expect(page.locator("main").getByText("Google")).toHaveCount(0);
});
