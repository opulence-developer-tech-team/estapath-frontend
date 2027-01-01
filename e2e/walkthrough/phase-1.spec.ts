import { expect, Page, test, TestInfo } from "@playwright/test";
import { clickSignOut } from "../signOut";
import {
  alert,
  apiAs,
  auditScreen,
  CHANGED_PASSWORD,
  inboxCount,
  isPhone,
  menuLabels,
  navTo,
  NEW_PASSWORD,
  newPerson,
  nextEmail,
  notice,
  Person,
  qaEmail,
  resetResults,
  runId,
  Scenario,
  seedPassword,
  SEEDED,
  seeHeading,
  seeText,
  setOnline,
  skipTour,
  lookAroundFirst,
  greeting,
  homeAddress,
} from "./support";

// Phase 1 walkthrough: sign-up, sign-in, team, password reset, isolation,
// platform admin, real-user behaviour and accessibility. Later phases add
// phase-2.spec.ts and so on; every run repeats all of them.
test.describe.configure({ mode: "serial" });

const ID = runId();
const COOLDOWN_MS = 31_000;
const CODE_TTL_MS = 10 * 60_000;

interface Account {
  email: string;
  password: string;
  company: string;
  firstName: string;
}

// Shared by the scenarios of one project (phone or desktop).
const state: {
  owner?: Account;
  upper?: Account;
  rep?: Account;
  expired?: { person: Person; email: string; startedAt: number };
} = {};

// ── Screen helpers (what a user does) ───────────────────────────────────────

// Inputs by their visible label; Next keeps earlier pages mounted but hidden.
const field = (page: Page, label: string | RegExp) => page.getByLabel(label, { exact: typeof label === "string" }).filter({ visible: true }).first();
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" }).first();
const row = (page: Page, text: string) => page.locator("li").filter({ hasText: text }).filter({ visible: true }).first();

const openSignUp = async (page: Page) => {
  await page.goto("/sign-up");
  await expect(button(page, "Create account")).toBeEnabled();
};

const fillSignUp = async (page: Page, account: Account, lastName = "Walker") => {
  await openSignUp(page);
  await field(page, "Company name").fill(account.company);
  await field(page, "First name").fill(account.firstName);
  await field(page, "Last name").fill(lastName);
  await field(page, "Work email").fill(account.email);
  await field(page, "Password").fill(account.password);
  await field(page, "Confirm password").fill(account.password);
};

const enterCode = async (page: Page, code: string) => {
  await field(page, "Code").fill(code);
  await button(page, "Verify email").click();
};

const signIn = async (page: Page, email: string, password: string) => {
  await page.goto("/sign-in");
  await field(page, "Email").fill(email);
  await button(page, "Continue").click();
  await field(page, "Password").fill(password);
  await button(page, "Sign in").click();
};

const expectSignedIn = async (page: Page, firstName: string, isRep = false) => {
  await expect(page).toHaveURL(homeAddress(isRep));
  await seeHeading(page, greeting(firstName));
};

// A new company's Owner, after the code: setup first, then Home.
const expectNewCompany = async (page: Page, firstName: string) => {
  await lookAroundFirst(page);
  await expectSignedIn(page, firstName);
};

// The one answer to a code that doesn't work, whatever the reason (19 §D9).
const CODE_REFUSED = "That code didn't work. A code lasts 10 minutes and allows 5 tries.";
const CODE_ASKED = "If this email is waiting for a code, a new one is on its way.";

const expectSentToSignIn = async (page: Page) => {
  await expect(page).toHaveURL(/\/sign-in/);
  // Step-by-step sign-in (UI-M G): the email step.
  await expect(button(page, "Continue")).toBeVisible();
};

const signOut = async (page: Page) => {
  await clickSignOut(page);
  await expectSentToSignIn(page);
};

// Sign up and verify a new company through the screens.
const createCompany = async (person: Person, account: Account) => {
  const before = inboxCount(account.email);
  await fillSignUp(person.page, account);
  await button(person.page, "Create account").click();
  await expect(person.page).toHaveURL(/\/verify-email/);
  const email = await nextEmail(account.email, before);
  await enterCode(person.page, email.code!);
  await expectNewCompany(person.page, account.firstName);
};

const newAccount = (testInfo: TestInfo, scenario: string, company: string, firstName = "Ada"): Account => ({
  email: qaEmail(scenario, testInfo.project.name, ID),
  password: NEW_PASSWORD,
  company,
  firstName,
});

const waitUntil = async (time: number) => {
  const left = time - Date.now();
  if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));
};

test.beforeAll(({ browser }, testInfo) => {
  void browser;
  resetResults(testInfo.project.name);
});

// A run that stopped half-way through scenario 6 can leave Demo Estates Ltd
// suspended. Before starting, the platform admin reactivates it through the
// console, as an operator would.
test("0. Starting state", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "0", "Starting state");
  await s.step("Demo Estates Ltd is active (platform console)", "Active; reactivated first if an earlier run left it suspended", async () => {
    const admin = await newPerson(browser, testInfo);
    const { page } = admin;
    await page.goto("/platform-admin/login");
    await field(page, "Email").fill(SEEDED.platformAdmin);
    await button(page, "Continue").click();
    await field(page, "Password").fill(seedPassword());
    await button(page, "Sign in").click();
    await seeHeading(page, "Organisations");
    await page.getByRole("search").getByLabel("Search by company name").fill(SEEDED.demoOrg);
    await page.getByRole("search").getByRole("button", { name: "Search" }).click();
    const demo = row(page, SEEDED.demoOrg);
    await expect(demo).toBeVisible();
    const wasSuspended = await demo.getByRole("button", { name: "Reactivate" }).isVisible();
    if (wasSuspended) {
      await demo.getByRole("button", { name: "Reactivate" }).click();
      await expect(demo.getByRole("button", { name: "Suspend" })).toBeVisible();
    }
    await admin.context.close();
    return wasSuspended ? "Was suspended by an earlier run; reactivated." : "Already active.";
  }, { critical: true });
});

// ── 1. Sign-up ──────────────────────────────────────────────────────────────

test("1. Sign-up", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "1", "Sign-up");
  const user = await newPerson(browser, testInfo);
  const { page } = user;
  const owner = newAccount(testInfo, "signup", `QA Signup ${testInfo.project.name} ${ID}`);
  state.owner = owner;

  // Started first: its code must be 10 minutes old when it is tried (1b).
  const expiredEmail = qaEmail("expired", testInfo.project.name, ID);
  await s.step("Expired code (setup): sign up and leave the code unused", "Code page opens; the code is used after 10 minutes (step 1b)", async () => {
    const person = await newPerson(browser, testInfo);
    await fillSignUp(person.page, { ...owner, email: expiredEmail, company: `QA Expired ${ID}` });
    await button(person.page, "Create account").click();
    await expect(person.page).toHaveURL(/\/verify-email/);
    await nextEmail(expiredEmail, 0);
    state.expired = { person, email: expiredEmail, startedAt: Date.now() };
  });

  await s.step("Open the sign-up page", "Country defaults to Nigeria, currency NGN, time zone Africa/Lagos", async () => {
    await openSignUp(page);
    const country = await field(page, "Country").evaluate((el: HTMLSelectElement) => el.selectedOptions[0]?.text);
    const currency = await field(page, "Currency").inputValue();
    const zone = await field(page, "Time zone").inputValue();
    expect([country, currency, zone]).toEqual(["Nigeria", "NGN", "Africa/Lagos"]);
    return `Country ${country}, currency ${currency}, time zone ${zone}.`;
  });

  let codes = 0;
  await s.step("Fill in the form and create the account", "Code page names the email; a code arrives", async () => {
    codes = inboxCount(owner.email);
    await fillSignUp(page, owner);
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
    await seeText(page, owner.email);
    await nextEmail(owner.email, codes);
    codes += 1;
  }, { critical: true });

  await s.step("Ask for a new code straight away", "No resend button yet; a countdown says when it's possible", async () => {
    await expect(page.getByText(/You can ask for a new code in \d+s/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send a new code" })).toHaveCount(0);
  });

  await s.step("Type a wrong code", "Error: the code didn't work; still on the code page", async () => {
    const real = (await nextEmail(owner.email, codes - 1)).code!;
    await enterCode(page, real === "000000" ? "111111" : "000000");
    await expect(alert(page)).toContainText(CODE_REFUSED);
    await expect(page).toHaveURL(/\/verify-email/);
    return `Shown: "${await alert(page).innerText()}"`;
  });

  await s.step("Wait 30 s and ask for a new code", "Button appears after the countdown; the same words for any email; a new code arrives", async () => {
    await expect(button(page, "Send a new code")).toBeVisible({ timeout: 45_000 });
    await button(page, "Send a new code").click();
    await expect(notice(page)).toContainText(CODE_ASKED);
    await nextEmail(owner.email, codes);
    codes += 1;
  });

  await s.step("Enter the new code", "Signed in, in setup; Home greets the user by first name", async () => {
    const email = await nextEmail(owner.email, codes - 1);
    await enterCode(page, email.code!);
    await expectNewCompany(page, owner.firstName);
  }, { critical: true });

  await s.step("Open Company settings", "Shows the company name, Nigeria, NGN and Africa/Lagos", async () => {
    await navTo(page, "Company");
    await expect(field(page, "Company name")).toHaveValue(owner.company);
    await expect(field(page, "Country")).toHaveValue(/NG|Nigeria/);
    await expect(field(page, "Currency")).toHaveValue("NGN");
    await expect(field(page, "Time zone")).toHaveValue("Africa/Lagos");
  });
  await s.shot(page, "signed-up-company");

  // Lockout: 5 wrong codes, then even the right one is refused until a new code.
  const lock = newAccount(testInfo, "lockout", `QA Lockout ${ID}`);
  const locker = await newPerson(browser, testInfo);
  await s.step("Lockout: sign up another company", "Code page", async () => {
    await fillSignUp(locker.page, lock);
    await button(locker.page, "Create account").click();
    await expect(locker.page).toHaveURL(/\/verify-email/);
  });
  let lockCode = "";
  const lockStarted = Date.now();
  await s.step("Lockout: type 5 wrong codes", "Each says the code didn't work", async () => {
    lockCode = (await nextEmail(lock.email, 0)).code!;
    const wrong = lockCode === "123456" ? "654321" : "123456";
    for (let i = 0; i < 5; i += 1) {
      await enterCode(locker.page, wrong);
      await expect(alert(locker.page)).toContainText(CODE_REFUSED);
    }
  });
  await s.step("Lockout: type a 6th code, the correct one", "Refused, with the same words: 5 tries are used up", async () => {
    await enterCode(locker.page, lockCode);
    await expect(alert(locker.page)).toContainText(CODE_REFUSED);
    await expect(locker.page).toHaveURL(/\/verify-email/);
    return `Shown: "${await alert(locker.page).innerText()}"`;
  });
  await s.step("Lockout: ask for a new code and use it", "New code works; signed in", async () => {
    await waitUntil(lockStarted + COOLDOWN_MS);
    await expect(button(locker.page, "Send a new code")).toBeVisible({ timeout: 45_000 });
    await button(locker.page, "Send a new code").click();
    await expect(notice(locker.page)).toContainText(CODE_ASKED);
    const fresh = await nextEmail(lock.email, 1);
    await enterCode(locker.page, fresh.code!);
    await expectNewCompany(locker.page, lock.firstName);
  });
  await s.shot(locker.page, "lockout-recovered");
  await locker.context.close();

  const visitor = await newPerson(browser, testInfo);
  // 19 §D9: the screen tells nobody that an email has an account; its inbox is told.
  await s.step("Sign up with an email that already has an account", "The same code page as anyone; no code is sent, and an email tells the account's owner", async () => {
    const before = inboxCount(owner.email);
    await fillSignUp(visitor.page, { ...owner, company: `QA Duplicate ${ID}` });
    await button(visitor.page, "Create account").click();
    await expect(visitor.page).toHaveURL(/\/verify-email/);
    await seeText(visitor.page, owner.email);
    const told = await nextEmail(owner.email, before);
    expect(told.code).toBeNull();
    await enterCode(visitor.page, "000000");
    await expect(alert(visitor.page)).toContainText(CODE_REFUSED);
    return `Shown: "${await alert(visitor.page).innerText()}"`;
  });
  await s.step("Sign up again with an email still waiting for its code", "The same code page; the newest sign-up counts, and its code signs in", async () => {
    const waiting = qaEmail("waiting", testInfo.project.name, ID);
    await fillSignUp(visitor.page, { ...owner, email: waiting, company: `QA Waiting ${ID}` });
    await button(visitor.page, "Create account").click();
    await expect(visitor.page).toHaveURL(/\/verify-email/);
    await nextEmail(waiting, 0);
    await waitUntil(Date.now() + COOLDOWN_MS);
    await fillSignUp(visitor.page, { ...owner, email: waiting, company: `QA Waiting Again ${ID}` });
    await button(visitor.page, "Create account").click();
    await expect(visitor.page).toHaveURL(/\/verify-email/);
    await enterCode(visitor.page, (await nextEmail(waiting, 1)).code!);
    await expectNewCompany(visitor.page, owner.firstName);
    await navTo(visitor.page, "Company");
    await expect(field(visitor.page, "Company name")).toHaveValue(`QA Waiting Again ${ID}`);
    await signOut(visitor.page);
    return "The 7-day clean-up is covered by API tests (time can't pass in a walkthrough).";
  });
  await s.step("Sign up with a seeded demo owner's email", "The same code page as anyone", async () => {
    await fillSignUp(visitor.page, { ...owner, email: SEEDED.owner, company: `QA Duplicate ${ID}` });
    await button(visitor.page, "Create account").click();
    await expect(visitor.page).toHaveURL(/\/verify-email/);
    await seeText(visitor.page, SEEDED.owner);
  });

  const upper = newAccount(testInfo, "upper", `QA Upper ${ID}`, "Bola");
  state.upper = upper;
  await s.step("Sign up with an uppercase email wrapped in spaces", "Accepted; the code page shows it in lower case", async () => {
    const typed = `  ${upper.email.toUpperCase()}  `;
    await fillSignUp(visitor.page, { ...upper, email: typed });
    await button(visitor.page, "Create account").click();
    await expect(visitor.page).toHaveURL(/\/verify-email/);
    await seeText(visitor.page, upper.email);
    const code = (await nextEmail(upper.email, 0)).code!;
    await enterCode(visitor.page, code);
    await expectNewCompany(visitor.page, upper.firstName);
  });
  await s.step("Sign out and sign in with the lower-case email", "Signed in: it is the same account", async () => {
    await signOut(visitor.page);
    await signIn(visitor.page, upper.email, upper.password);
    await expectSignedIn(visitor.page, upper.firstName);
    await signOut(visitor.page);
  });

  await s.step("Company name of 300 characters", "Clear error about the name's length; no account created", async () => {
    await fillSignUp(visitor.page, { ...owner, email: qaEmail("longname", testInfo.project.name, ID), company: "L".repeat(300) });
    await button(visitor.page, "Create account").click();
    await expect(alert(visitor.page)).toBeVisible();
    await expect(visitor.page).toHaveURL(/\/sign-up/);
    return `Shown: "${await alert(visitor.page).innerText()}"`;
  });

  const emoji = newAccount(testInfo, "emoji", `🏡 Ọ̀yọ́ Homes & Co. 🌴 ${ID}`, "Ìfẹ́");
  await s.step("Company name with emoji and Yoruba accents", "Accepted and shown exactly as typed", async () => {
    await createCompany(visitor, emoji);
    await navTo(visitor.page, "Company");
    await expect(field(visitor.page, "Company name")).toHaveValue(emoji.company);
  });
  await s.shot(visitor.page, "emoji-company");
  await visitor.context.close();
  await user.context.close();
});

// ── 2. Login and logout ─────────────────────────────────────────────────────

test("2. Login and logout", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "2", "Login and logout");
  const owner = state.owner!;
  const first = await newPerson(browser, testInfo);
  const { page } = first;

  await s.step("Sign in with a wrong password", "Error: email or password is incorrect", async () => {
    await signIn(page, owner.email, "Wrong!Passw0rd");
    await expect(alert(page)).toContainText("Email or password is incorrect.");
    await expect(page).toHaveURL(/\/sign-in/);
  });

  const unverified = newAccount(testInfo, "unverified", `QA Unverified ${ID}`, "Chidi");
  await s.step("Sign in to an account whose email isn't verified", "Taken to the code page; the emailed code signs in", async () => {
    await fillSignUp(page, unverified);
    await button(page, "Create account").click();
    await expect(page).toHaveURL(/\/verify-email/);
    await nextEmail(unverified.email, 0);
    await waitUntil(Date.now() + COOLDOWN_MS);
    await signIn(page, unverified.email, unverified.password);
    await expect(page).toHaveURL(/\/verify-email/);
    const code = (await nextEmail(unverified.email, 1)).code!;
    await enterCode(page, code);
    await expectNewCompany(page, unverified.firstName);
    await signOut(page);
  });

  await s.step("Sign in with the right password", "Dashboard", async () => {
    await signIn(page, owner.email, owner.password);
    await expectSignedIn(page, owner.firstName);
  });
  await s.step("Sign out", "Back on sign-in", () => signOut(page));
  await s.step("Press Back after signing out", "No signed-in page or data is shown", async () => {
    await page.goBack().catch(() => null);
    await page.waitForTimeout(2000);
    await expect(page.getByRole("heading", { name: greeting() })).toHaveCount(0);
    return `Back went to ${page.url() === "about:blank" ? "the page before sign-in" : new URL(page.url()).pathname}; nothing signed-in shown.`;
  });
  await s.step("Open /dashboard by its address", "Sent to sign in, and back to the dashboard afterwards", async () => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/sign-in\?redirectTo=%2Fdashboard/);
    await field(page, "Email").fill(owner.email);
    await button(page, "Continue").click();
    await field(page, "Password").fill(owner.password);
    await button(page, "Sign in").click();
    await expectSignedIn(page, owner.firstName);
  });

  const second = await newPerson(browser, testInfo);
  await s.step("Sign in on a second device", "Dashboard on both", async () => {
    await signIn(second.page, owner.email, owner.password);
    await expectSignedIn(second.page, owner.firstName);
  });
  await s.step("Security → Sign out of all devices on the first device", "First device is on sign-in", async () => {
    await navTo(page, "Security");
    await button(page, "Sign out of all devices").click();
    await expectSentToSignIn(page);
  });
  await s.step("Second device: next action (open Team)", "Sent to sign in", async () => {
    await navTo(second.page, "Team");
    await expectSentToSignIn(second.page);
  });
  await s.shot(second.page, "signed-out-everywhere");

  await s.step("Delete the access cookie, then open Team", "Team loads: the session refreshes silently", async () => {
    await signIn(page, owner.email, owner.password);
    await expectSignedIn(page, owner.firstName);
    await first.context.clearCookies({ name: "estapath_at" });
    await navTo(page, "Team");
    await expect(row(page, owner.email)).toBeVisible();
    const cookies = await first.context.cookies();
    expect(cookies.some((cookie) => cookie.name === "estapath_at")).toBe(true);
  });

  await s.step("Close the browser and open it again later", "Still signed in (the session lasts 30 days)", async () => {
    const saved = await first.context.storageState();
    await first.context.close();
    // A browser restart keeps cookies with an expiry date and drops the rest.
    const reopened = await newPerson(browser, testInfo, { ...saved, cookies: saved.cookies.filter((cookie) => cookie.expires > 0) });
    await reopened.page.goto("/dashboard");
    await expectSignedIn(reopened.page, owner.firstName);
    await s.shot(reopened.page, "reopened-browser");
    await reopened.context.close();
  });
  await second.context.close();
});

// ── 3. Team ─────────────────────────────────────────────────────────────────

test("3. Team", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "3", "Team");
  const owner = state.owner!;
  const boss = await newPerson(browser, testInfo);
  const { page } = boss;
  const rep: Account = { ...newAccount(testInfo, "rep", owner.company, "Tunde") };
  state.rep = rep;
  const repName = "Tunde Bakare";

  await s.step("Owner opens Team", "Owner listed as '(you)'; invite form; no pending invitations", async () => {
    await signIn(page, owner.email, owner.password);
    await expectSignedIn(page, owner.firstName);
    await navTo(page, "Team");
    await expect(row(page, owner.email)).toContainText("(you)");
    await seeText(page, "No pending invitations.");
  });

  let link = "";
  await s.step("Invite a sales rep", "'Invitation sent to …'; listed under pending invitations; email arrives with a link", async () => {
    await field(page, "Email").fill(rep.email);
    await field(page, "First name (optional)").fill(rep.firstName);
    await button(page, "Send invitation").click();
    await expect(notice(page)).toContainText(`Invitation sent to ${rep.email}.`);
    await expect(row(page, rep.email)).toContainText("Sales rep");
    link = (await nextEmail(rep.email, 0)).link ?? "";
    expect(link, "the invitation email in the log has a link").toMatch(/accept-invite\?token=/);
  }, { critical: true });

  const repPerson = await newPerson(browser, testInfo);
  await s.step("Rep opens the link and joins", "'Join <company>' with the email filled in; after joining, Today greets Tunde", async () => {
    await repPerson.page.goto(link);
    await seeHeading(repPerson.page, `Join ${owner.company}`);
    await expect(field(repPerson.page, "Email")).toHaveValue(rep.email);
    await expect(field(repPerson.page, "First name")).toHaveValue(rep.firstName);
    await field(repPerson.page, "Last name").fill("Bakare");
    await field(repPerson.page, "Password").fill(rep.password);
    await field(repPerson.page, "Confirm password").fill(rep.password);
    await button(repPerson.page, "Join team").click();
    await expectSignedIn(repPerson.page, rep.firstName, true);
    await skipTour(repPerson.page);
  }, { critical: true });

  await s.step("Rep signs out and signs in again", "Today", async () => {
    await signOut(repPerson.page);
    await signIn(repPerson.page, rep.email, rep.password);
    await expectSignedIn(repPerson.page, rep.firstName, true);
  });

  // Phase 2 added Estates (read only for reps); Phase 3 added Buyers and Inspections.
  // Collections joined every role's menu in P4-S4 (a rep sees their own
  // buyers' collections); a rep without payment permissions has no Payments.
  await s.step("Rep's menu", "Only Today, Buyers, Collections, Inspections, Dashboard, Estates, Security and Show me around", async () => {
    // UI-M: on a phone some are under More, so compare the set.
    const links = await menuLabels(repPerson.page);
    expect([...links].sort()).toEqual(["Buyers", "Collections", "Dashboard", "Estates", "Inspections", "My figures", "Security", "Show me around", "Today"]);
  });
  await s.step("Rep types the Team, Company and Support access addresses", "Each says 'You do not have access to this.'; no team data", async () => {
    for (const address of ["/settings/team", "/settings/organization", "/settings/support-access"]) {
      await repPerson.page.goto(address);
      await expect(repPerson.page.getByText("You do not have access to this.").first()).toBeVisible();
      await expect(repPerson.page.getByText(owner.email)).toHaveCount(0);
    }
  });
  await s.shot(repPerson.page, "rep-blocked");

  await s.step("Attack: rep calls the team APIs directly", "403 for listing, inviting, changing roles and deactivating", async () => {
    const api = apiAs(repPerson);
    const users = await api.get("/users");
    const invite = await api.write("post", "/invitations", { email: `x-${ID}@example.com`, role: "sales_rep" });
    const self = ((await (await api.get("/auth/me")).json()).data.user as { id: string }).id;
    const promote = await api.write("patch", `/users/${self}/role`, { role: "owner_admin" });
    const codes = [users.status(), invite.status(), promote.status()];
    expect(codes).toEqual([403, 403, 403]);
    return `Status codes: ${codes.join(", ")}.`;
  });

  await s.step("Owner reloads Team", "Rep listed as Active with a role picker and permissions", async () => {
    await page.reload();
    await expect(row(page, rep.email)).toContainText("Active");
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).toBeVisible();
  });
  await s.step("Owner gives 'Record payments', reloads", "Still ticked after reload", async () => {
    await row(page, rep.email).getByRole("checkbox", { name: "Record payments" }).check();
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).toBeChecked();
    await expect(row(page, rep.email)).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).toBeChecked();
  });
  await s.step("Owner removes it, reloads", "Unticked after reload", async () => {
    await row(page, rep.email).getByRole("checkbox", { name: "Record payments" }).uncheck();
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).not.toBeChecked();
    await expect(row(page, rep.email)).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).not.toBeChecked();
  });
  await s.step("Owner makes the rep an Owner/Admin, then a Sales rep again", "Shows 'All permissions', then the permission boxes again", async () => {
    await page.getByRole("combobox", { name: `Role for ${repName}` }).selectOption({ label: "Owner/Admin" });
    await expect(row(page, rep.email)).toContainText("All permissions");
    await page.getByRole("combobox", { name: `Role for ${repName}` }).selectOption({ label: "Sales rep" });
    await expect(row(page, rep.email).getByRole("checkbox", { name: "Record payments" })).toBeVisible();
  });
  await s.step("Owner tries to make themself a Sales rep (the only Owner/Admin)", "Refused with a clear message; still Owner/Admin after reload", async () => {
    const ownerName = `${owner.firstName} Walker`;
    await page.getByRole("combobox", { name: `Role for ${ownerName}` }).selectOption({ label: "Sales rep" });
    const message = row(page, owner.email).locator("p[role=alert]");
    await expect(message).toBeVisible();
    const text = await message.innerText();
    await page.reload();
    await expect(page.getByRole("combobox", { name: `Role for ${ownerName}` })).toHaveValue("owner_admin");
    return `Shown: "${text}"`;
  });

  await s.step("Owner deactivates the rep while the rep is signed in", "Rep shows Deactivated", async () => {
    await row(page, rep.email).getByRole("button", { name: "Deactivate" }).click();
    await expect(row(page, rep.email)).toContainText("Deactivated");
  });
  await s.step("Rep's next action (reload the page)", "Rep is sent to sign in", async () => {
    await repPerson.page.goto("/dashboard");
    await expectSentToSignIn(repPerson.page);
  });
  await s.step("Rep tries to sign in", "Refused: account deactivated", async () => {
    await signIn(repPerson.page, rep.email, rep.password);
    await expect(alert(repPerson.page)).toContainText(/deactivated/i);
  });
  await s.shot(repPerson.page, "rep-deactivated");
  await s.step("Owner reactivates; rep signs in", "Active again; rep reaches Today", async () => {
    await row(page, rep.email).getByRole("button", { name: "Reactivate" }).click();
    await expect(row(page, rep.email)).toContainText("Active");
    await signIn(repPerson.page, rep.email, rep.password);
    await expectSignedIn(repPerson.page, rep.firstName, true);
  });

  // Resend, revoke, and using a link twice.
  const invitee = qaEmail("invitee", testInfo.project.name, ID);
  let firstLink = "";
  let secondLink = "";
  await s.step("Invite someone else, then press Resend", "A second email arrives with a link", async () => {
    await field(page, "Email").fill(invitee);
    await button(page, "Send invitation").click();
    await expect(row(page, invitee)).toBeVisible();
    firstLink = (await nextEmail(invitee, 0)).link!;
    await row(page, invitee).getByRole("button", { name: "Resend" }).click();
    secondLink = (await nextEmail(invitee, 1)).link!;
    expect(secondLink).toBeTruthy();
  });
  const stranger = await newPerson(browser, testInfo);
  await s.step("Open the first (old) link", "Says the invitation is no longer valid; no form", async () => {
    await stranger.page.goto(firstLink);
    await expect(alert(stranger.page)).toBeVisible();
    await expect(button(stranger.page, "Join team")).toHaveCount(0);
    return `Shown: "${await alert(stranger.page).innerText()}"`;
  });
  await s.step("Owner revokes the invitation; open the new link", "Gone from pending; the link says it is no longer valid", async () => {
    await row(page, invitee).getByRole("button", { name: "Revoke" }).click();
    await expect(page.locator("li").filter({ hasText: invitee })).toHaveCount(0);
    await stranger.page.goto(secondLink);
    await expect(alert(stranger.page)).toBeVisible();
    await expect(button(stranger.page, "Join team")).toHaveCount(0);
  });
  await s.shot(stranger.page, "revoked-link");

  const twice = qaEmail("twice", testInfo.project.name, ID);
  // A1 (14 December 2026): for 10 minutes after joining, the same link and
  // the password just set sign the person in again (the first answer may
  // have been lost). Anyone else with the link is refused.
  await s.step("Accept an invitation, then open the same link again in another browser", "Second time, within the 10-minute repeat window: a different password is refused as expired or already used; not signed in", async () => {
    await field(page, "Email").fill(twice);
    await button(page, "Send invitation").click();
    const once = (await nextEmail(twice, 0)).link!;
    const joiner = await newPerson(browser, testInfo);
    await joiner.page.goto(once);
    await field(joiner.page, "First name").fill("Twice");
    await field(joiner.page, "Last name").fill("Twice");
    await field(joiner.page, "Password").fill(NEW_PASSWORD);
    await field(joiner.page, "Confirm password").fill(NEW_PASSWORD);
    await button(joiner.page, "Join team").click();
    await expect(joiner.page).toHaveURL(homeAddress(true));
    await joiner.context.close();
    await stranger.page.goto(once);
    await field(stranger.page, "First name").fill("Stranger");
    await field(stranger.page, "Last name").fill("Stranger");
    await field(stranger.page, "Password").fill(`${NEW_PASSWORD}x`);
    await field(stranger.page, "Confirm password").fill(`${NEW_PASSWORD}x`);
    await button(stranger.page, "Join team").click();
    await expect(alert(stranger.page)).toContainText(/expired or was already used/i);
    await expect(stranger.page).toHaveURL(/\/accept-invite/);
  });
  await s.step("Owner comes back to the Team tab (no reload) after the invitation was accepted", "The invitation leaves Pending invitations by itself", async () => {
    await expect(page.locator("section").filter({ hasText: "Pending invitations" }).getByText(twice)).toBeVisible();
    // Switching back to the tab: the browser fires focus on the window.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator("section").filter({ hasText: "Pending invitations" }).getByText(twice)).toHaveCount(0);
  });
  await s.step("Owner reloads Team after the invitation was accepted", "The new member is listed; the invitation is no longer pending", async () => {
    await page.reload();
    await expect(row(page, twice)).toContainText("Active");
    await expect(page.locator("section").filter({ hasText: "Pending invitations" }).getByText(twice)).toHaveCount(0);
  });
  await s.shot(page, "team-end-state");
  await stranger.context.close();
  await repPerson.context.close();
  await boss.context.close();
});

// ── 4. Password reset ───────────────────────────────────────────────────────

test("4. Password reset", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "4", "Password reset");
  const account = state.upper!;
  const other = await newPerson(browser, testInfo);
  const user = await newPerson(browser, testInfo);
  const { page } = user;

  await s.step("Signed in on another device", "Dashboard", async () => {
    await signIn(other.page, account.email, account.password);
    await expectSignedIn(other.page, account.firstName);
  });

  let sent = 0;
  await s.step("Sign in → email → Continue → Forgot password? → enter email → Send code", "Reset page with the email filled in; a code arrives", async () => {
    sent = inboxCount(account.email);
    await page.goto("/sign-in");
    // Step-by-step sign-in (UI-M G): the link is on the password step.
    await field(page, "Email").fill(account.email);
    await button(page, "Continue").click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await seeHeading(page, "Reset your password");
    await field(page, "Email").fill(account.email);
    await button(page, "Send code").click();
    await expect(page).toHaveURL(/\/reset-password/);
    await expect(field(page, "Email")).toHaveValue(account.email);
    await seeHeading(page, "Choose a new password");
    await nextEmail(account.email, sent);
    sent += 1;
  }, { critical: true });
  const knownPageText = await page.locator("main, body").first().innerText();

  await s.step("Enter a wrong code with a new password", "Error: the code didn't work", async () => {
    const real = (await nextEmail(account.email, sent - 1)).code!;
    await field(page, "Code").fill(real === "000000" ? "111111" : "000000");
    await field(page, "New password").fill(CHANGED_PASSWORD);
    await field(page, "Confirm new password").fill(CHANGED_PASSWORD);
    await button(page, "Change password").click();
    await expect(alert(page)).toContainText(CODE_REFUSED);
  });
  await s.step("Enter the right code", "Sign-in page: 'Password changed. Sign in with your new password.'", async () => {
    const real = (await nextEmail(account.email, sent - 1)).code!;
    await field(page, "Code").fill(real);
    await field(page, "New password").fill(CHANGED_PASSWORD);
    await field(page, "Confirm new password").fill(CHANGED_PASSWORD);
    await button(page, "Change password").click();
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(notice(page)).toContainText("Password changed.");
  });
  await s.shot(page, "password-changed");
  await s.step("Other device: next action (open Team)", "Sent to sign in", async () => {
    await navTo(other.page, "Team");
    await expectSentToSignIn(other.page);
  });
  await s.step("Sign in with the old password", "Error: email or password is incorrect", async () => {
    await signIn(page, account.email, account.password);
    await expect(alert(page)).toContainText("Email or password is incorrect.");
  });
  await s.step("Sign in with the new password", "Dashboard", async () => {
    await signIn(page, account.email, CHANGED_PASSWORD);
    await expectSignedIn(page, account.firstName);
    account.password = CHANGED_PASSWORD;
  });
  await s.step("Forgot password for an email with no account", "Same reset page and wording as for a real account; no email sent", async () => {
    const nobody = qaEmail("nobody", testInfo.project.name, ID);
    const stranger = await newPerson(browser, testInfo);
    await stranger.page.goto("/forgot-password");
    await field(stranger.page, "Email").fill(nobody);
    await button(stranger.page, "Send code").click();
    await expect(stranger.page).toHaveURL(/\/reset-password/);
    await seeHeading(stranger.page, "Choose a new password");
    const unknownText = await stranger.page.locator("main, body").first().innerText();
    expect(unknownText).toEqual(knownPageText);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(inboxCount(nobody)).toBe(0);
    await s.shot(stranger.page, "unknown-email");
    await stranger.context.close();
  });
  await other.context.close();
  await user.context.close();
});

// ── 5. Isolation (attack test) ──────────────────────────────────────────────

test("5. Isolation between companies", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "5", "Isolation between companies (attack test)");
  const password = seedPassword();
  const demo = await newPerson(browser, testInfo);
  const attacker = await newPerson(browser, testInfo);
  const target = qaEmail("isolation", testInfo.project.name, ID);
  let demoUserId = "";
  let demoInvitationId = "";

  await s.step("Demo Estates owner invites someone (the target invitation)", "Pending invitation listed", async () => {
    await signIn(demo.page, SEEDED.owner, password);
    await expect(demo.page).toHaveURL(/\/dashboard/);
    await navTo(demo.page, "Team");
    await field(demo.page, "Email").fill(target);
    await button(demo.page, "Send invitation").click();
    await expect(row(demo.page, target)).toBeVisible();
    // The IDs an attacker would have to guess.
    const users = (await (await apiAs(demo).get("/users")).json()).data.users as { id: string; email: string }[];
    demoUserId = users.find((u) => u.email === SEEDED.rep)!.id;
    const invitations = (await (await apiAs(demo).get("/invitations")).json()).data.invitations as { id: string; email: string }[];
    demoInvitationId = invitations.find((i) => i.email === target)!.id;
  }, { critical: true });

  await s.step("Second Homes owner signs in and opens Team", "Sees only Second Homes people", async () => {
    await signIn(attacker.page, SEEDED.owner2, password);
    await expect(attacker.page).toHaveURL(/\/dashboard/);
    await navTo(attacker.page, "Team");
    await expect(row(attacker.page, SEEDED.owner2)).toBeVisible();
    await expect(attacker.page.getByText(SEEDED.owner, { exact: true })).toHaveCount(0);
    await expect(attacker.page.getByText(target)).toHaveCount(0);
  });

  await s.step("Put Demo Estates IDs into the team APIs", "Every call is 404 or 403 and returns no Demo Estates data", async () => {
    const api = apiAs(attacker);
    const calls = [
      ["PATCH role", await api.write("patch", `/users/${demoUserId}/role`, { role: "owner_admin" })],
      ["PATCH permissions", await api.write("patch", `/users/${demoUserId}/permissions`, { permissions: ["export_data"] })],
      ["PATCH deactivate", await api.write("patch", `/users/${demoUserId}/deactivate`)],
      ["PATCH reactivate", await api.write("patch", `/users/${demoUserId}/reactivate`)],
      ["POST invitation resend", await api.write("post", `/invitations/${demoInvitationId}/resend`)],
      ["PATCH invitation revoke", await api.write("patch", `/invitations/${demoInvitationId}/revoke`)],
    ] as const;
    const results = await Promise.all(
      calls.map(async ([name, res]) => ({ name, status: res.status(), body: await res.text() }))
    );
    const leaks = results.filter((r) => ![403, 404].includes(r.status) || r.body.includes("example.com"));
    expect(leaks, JSON.stringify(leaks.map(({ name, status }) => ({ name, status })))).toEqual([]);
    const lists = [await (await api.get("/users")).text(), await (await api.get("/invitations")).text()];
    expect(lists.join(" ")).not.toContain(SEEDED.rep);
    expect(lists.join(" ")).not.toContain(target);
    return results.map((r) => `${r.name} ${r.status}`).join("; ") + ". Lists show only Second Homes.";
  });

  await s.step("Demo Estates data is unchanged", "Rep still a Sales rep and Active; invitation still pending", async () => {
    await demo.page.reload();
    await expect(row(demo.page, SEEDED.rep)).toContainText("Active");
    await expect(demo.page.getByRole("combobox", { name: /Role for/ }).nth(1)).toBeVisible();
    await expect(row(demo.page, target)).toBeVisible();
  });
  await s.shot(attacker.page, "second-homes-team");
  await s.step("Clean up: Demo Estates owner revokes the target invitation", "Removed from pending", async () => {
    await row(demo.page, target).getByRole("button", { name: "Revoke" }).click();
    await expect(demo.page.locator("li").filter({ hasText: target })).toHaveCount(0);
  });
  await demo.context.close();
  await attacker.context.close();
});

// ── 6. Platform admin ───────────────────────────────────────────────────────

test("6. Platform admin", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "6", "Platform admin");
  const password = seedPassword();
  const admin = await newPerson(browser, testInfo);
  const { page } = admin;
  const demoOwner = await newPerson(browser, testInfo);
  const newOrg = `QA Platform Org ${testInfo.project.name} ${ID}`;
  const newOwner = qaEmail("platformowner", testInfo.project.name, ID);
  const orgRow = (name: string) => row(page, name);
  // Organisations come a page at a time, newest first: find one by name.
  const findOrg = async (name: string) => {
    await page.getByRole("search").getByLabel("Search by company name").fill(name);
    await page.getByRole("search").getByRole("button", { name: "Search" }).click();
    await expect(orgRow(name)).toBeVisible();
  };

  await s.step("Platform sign-in with a wrong password", "Error shown; stays on the login page", async () => {
    await page.goto("/platform-admin/login");
    await field(page, "Email").fill(SEEDED.platformAdmin);
    await button(page, "Continue").click();
    await field(page, "Password").fill("Wrong!Passw0rd");
    await button(page, "Sign in").click();
    await expect(alert(page)).toBeVisible();
    await expect(page).toHaveURL(/\/platform-admin\/login/);
  });
  await s.step("Platform sign-in", "Organisations list, newest first, with pages", async () => {
    await field(page, "Password").fill(password);
    await button(page, "Sign in").click();
    await expect(page).toHaveURL(/\/platform-admin$/);
    await seeHeading(page, "Organisations");
    await expect(page.locator("main li").first()).toBeVisible();
    const pager = page.getByRole("navigation", { name: "Organisation pages" });
    return (await pager.count()) ? `Shown: "${await pager.locator("span").innerText()}"` : "One page of organisations.";
  }, { critical: true });
  await s.step("Search for Demo Estates Ltd and Second Homes Ltd", "Each is found by name", async () => {
    await findOrg(SEEDED.secondOrg);
    await findOrg(SEEDED.demoOrg);
  });
  await s.step("Open Health", "Database and Redis are up", async () => {
    await navTo(page, "Health");
    // Wait for the page itself: until Next has swapped it in, the visible
    // lists of terms are the Organisations page's phone cards.
    await seeHeading(page, "System health");
    // Visible only: the Organisations page stays mounted (hidden) and its
    // phone cards are lists of terms too.
    const services = page.locator("dl").filter({ visible: true });
    await expect(services).toContainText("Database");
    await expect(services.locator("div").filter({ hasText: "Database" })).toContainText("up");
    await expect(services.locator("div").filter({ hasText: "Redis" })).toContainText("up");
    await s.shot(page, "health");
    await navTo(page, "Organisations");
    await seeHeading(page, "Organisations");
  });

  await s.step("Create an organisation with an owner invitation", "'Organisation created and owner invited.'; listed; the owner gets an invitation", async () => {
    await field(page, "Company name").fill(newOrg);
    await field(page, "Owner's email").fill(newOwner);
    await field(page, "Owner's first name (optional)").fill("Ngozi");
    await button(page, "Create and invite owner").click();
    await expect(notice(page)).toContainText("Organisation created and owner invited.");
    await findOrg(newOrg);
  });
  const ngozi = await newPerson(browser, testInfo);
  await s.step("The new owner accepts the invitation", "Joins as Owner/Admin, in setup, and sees the owner menu", async () => {
    const link = (await nextEmail(newOwner, 0)).link!;
    await ngozi.page.goto(link);
    await seeHeading(ngozi.page, `Join ${newOrg}`);
    await seeText(ngozi.page, /invited as Owner\/Admin/);
    await field(ngozi.page, "Last name").fill("Eze");
    await field(ngozi.page, "Password").fill(NEW_PASSWORD);
    await field(ngozi.page, "Confirm password").fill(NEW_PASSWORD);
    await button(ngozi.page, "Join team").click();
    await expectNewCompany(ngozi.page, "Ngozi");
    expect(await menuLabels(ngozi.page)).toContain("Team");
  });
  await s.step("The header shows the company and the role (phone too)", "Company name and 'Owner/Admin' visible beside the account menu (phone) or Sign out", async () => {
    const summary = ngozi.page.getByTestId("account-summary");
    await expect(summary).toBeVisible();
    await expect(summary).toContainText(newOrg.slice(0, 12));
    await expect(summary).toContainText("Owner/Admin");
    await s.shot(ngozi.page, "header-company-role");
  });

  await s.step("Demo Estates owner is signed in", "Dashboard", async () => {
    await signIn(demoOwner.page, SEEDED.owner, password);
    await expect(demoOwner.page).toHaveURL(/\/dashboard/);
  });
  try {
    await s.step("Suspend Demo Estates Ltd (with a reason)", "Shows Suspended", async () => {
      await findOrg(SEEDED.demoOrg);
      await orgRow(SEEDED.demoOrg).getByRole("button", { name: "Suspend" }).click();
      await expect(orgRow(SEEDED.demoOrg)).toContainText("Suspended");
    });
    await s.step("Signed-in Demo owner: next action (open Team)", "Sent to sign in, or told the company is suspended; no team data", async () => {
      await navTo(demoOwner.page, "Team");
      await expect(demoOwner.page.getByText(SEEDED.rep)).toHaveCount(0);
      const url = demoOwner.page.url();
      const shown = await alert(demoOwner.page).innerText().catch(() => "");
      expect(url.includes("/sign-in") || /suspended/i.test(shown)).toBe(true);
      return url.includes("/sign-in") ? "Sent to sign in." : `Shown: "${shown}"`;
    });
    await s.step("Demo rep tries to sign in", "Refused: the company's account is suspended", async () => {
      const rep = await newPerson(browser, testInfo);
      await signIn(rep.page, SEEDED.rep, password);
      await expect(alert(rep.page)).toContainText(/suspended/i);
      await s.shot(rep.page, "suspended-sign-in");
      await rep.context.close();
    });
  } finally {
    await s.step("Reactivate Demo Estates Ltd", "Shows Active; its owner can sign in again", async () => {
      await page.reload();
      await findOrg(SEEDED.demoOrg);
      await orgRow(SEEDED.demoOrg).getByRole("button", { name: "Reactivate" }).click();
      await expect(orgRow(SEEDED.demoOrg)).toContainText("Active");
      await signIn(demoOwner.page, SEEDED.owner, password);
      await expect(demoOwner.page).toHaveURL(/\/dashboard/);
    });
  }

  // Support access.
  await s.step("Demo owner grants support access to a named admin for 72 hours", "'Access granted.'; listed as active", async () => {
    await navTo(demoOwner.page, "Support access");
    const staff = demoOwner.page.getByLabel("Support person");
    await expect(staff).toBeVisible();
    const names = await staff.locator("option").allInnerTexts();
    expect(names.length).toBeGreaterThan(0);
    await field(demoOwner.page, "What do you need help with?").fill(`QA walkthrough ${ID}`);
    await expect(field(demoOwner.page, "For how long")).toHaveValue("72");
    await button(demoOwner.page, "Grant access").click();
    await expect(notice(demoOwner.page)).toContainText("Access granted.");
    // In the grants list (the activity list below also names the reason),
    // once its refresh lands on the remote test database.
    const grants = demoOwner.page.getByRole("region", { name: "Access you've granted" });
    await expect(grants.locator("li").filter({ hasText: `QA walkthrough ${ID}` }).first()).toContainText(/active/i, { timeout: 30_000 });
    return `Support people offered: ${names.join(", ")}.`;
  });
  let orgId = "";
  const teamUrl = () => `/platform-admin/support/${orgId}`;
  await s.step("Platform admin opens Support access, then the Demo Estates team", "Demo Estates Ltd listed with the reason; its team shown read-only with a notice", async () => {
    await navTo(page, "Support access");
    await seeHeading(page, "Support access");
    const grant = row(page, SEEDED.demoOrg);
    await expect(grant).toContainText(`QA walkthrough ${ID}`);
    await grant.getByRole("link", { name: /Open team \(read-only\)/ }).click();
    await seeHeading(page, `${SEEDED.demoOrg}: team`);
    await expect(page.getByRole("note")).toContainText("Read-only support view");
    await expect(row(page, SEEDED.rep)).toContainText("Sales rep");
    await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
    orgId = page.url().split("/").pop()!;
    await s.shot(page, "support-team-view");
  }, { critical: true });
  await s.step("Attack: with the admin's session, try to change the Demo team", "Every write refused (401/403/404/405)", async () => {
    const api = apiAs(admin);
    const users = (await (await api.get(`/platform-admin/support/organizations/${orgId}/team`)).json()).data.users as { id: string; email: string }[];
    const repId = users.find((u) => u.email === SEEDED.rep)!.id;
    const writes = [
      await api.write("patch", `/users/${repId}/role`, { role: "owner_admin" }),
      await api.write("patch", `/platform-admin/support/organizations/${orgId}/team`, {}),
      await api.write("post", `/invitations`, { email: `support-${ID}@example.com`, role: "sales_rep" }),
    ].map((res) => res.status());
    expect(writes.every((status) => [401, 403, 404, 405].includes(status))).toBe(true);
    return `Writes refused with ${writes.join(", ")}.`;
  });
  await s.step("Demo owner sees the admin's view in Support access → Activity", "'Viewed your team (read-only)' by the named support person", async () => {
    await demoOwner.page.reload();
    const activity = demoOwner.page.locator("main section").filter({ hasText: "Activity" });
    await expect(activity.getByText("Viewed your team (read-only)").first()).toBeVisible();
    await expect(activity.locator("li").first()).toContainText("(Estapath support)");
  });
  await s.shot(demoOwner.page, "support-activity");
  await s.step("Owner revokes; the admin opens the team again", "Grant shows revoked; the admin is told there is no access and sees no team", async () => {
    await row(demoOwner.page, `QA walkthrough ${ID}`).getByRole("button", { name: "Revoke" }).click();
    await expect(row(demoOwner.page, `QA walkthrough ${ID}`)).toContainText(/revoked/i);
    await page.goto(teamUrl());
    await expect(alert(page)).toContainText("No active support access");
    await expect(page.getByText(SEEDED.rep)).toHaveCount(0);
    await navTo(page, "Support access");
    await expect(page.locator("main").getByText(`QA walkthrough ${ID}`)).toHaveCount(0);
  });

  await s.step("Demo owner opens Activity log, filtered to Support access", "Granted, viewed and revoked, each with who and when", async () => {
    await navTo(demoOwner.page, "Activity log");
    await seeHeading(demoOwner.page, "Activity log");
    await field(demoOwner.page, "Show").selectOption({ label: "Support access" });
    const log = demoOwner.page.getByRole("list", { name: "Activity log" });
    await expect(log.getByText(/^Granted support access to .+QA walkthrough/).first()).toBeVisible();
    await expect(log.getByText("Viewed your team (read-only)").first()).toBeVisible();
    await expect(log.getByText("Revoked support access").first()).toBeVisible();
    await s.shot(demoOwner.page, "activity-log-support");
  });
  await s.step("Activity log, Company details: the suspension and reactivation", "Both listed, the suspension with its reason, by Estapath support", async () => {
    await field(demoOwner.page, "Show").selectOption({ label: "Company details" });
    const log = demoOwner.page.getByRole("list", { name: "Activity log" });
    await expect(log.getByText("Suspended the company account: “QA walkthrough check”").first()).toBeVisible();
    await expect(log.getByText("Reactivated the company account").first()).toBeVisible();
    await expect(log.locator("li").filter({ hasText: "Suspended the company account" }).first()).toContainText("(Estapath support)");
  });
  await s.step("Activity log, Everything: go to older entries and back", "Older shows page 2 with different entries; Newer returns to page 1", async () => {
    // The last filter's entries stay on screen (aria-busy) until the
    // unfiltered page arrives: wait for it before noting the first entry.
    const everything = demoOwner.page.waitForResponse((res) => {
      const url = new URL(res.url());
      return url.pathname.endsWith("/api/v1/audit-events") && !url.searchParams.has("entity") && !url.searchParams.has("cursor");
    });
    await field(demoOwner.page, "Show").selectOption({ label: "Everything" });
    await everything;
    const log = demoOwner.page.getByRole("list", { name: "Activity log" });
    await expect(log).toHaveAttribute("aria-busy", "false");
    await expect(log.locator("li").first()).toBeVisible();
    const pages = demoOwner.page.getByRole("navigation", { name: "Activity log pages" });
    if ((await pages.count()) === 0) return "Fewer than 25 entries: one page.";
    const first = (await log.locator("li").first().textContent()) ?? "";
    await pages.getByRole("button", { name: "Older" }).click();
    await expect(pages).toContainText("Page 2");
    await expect(log.locator("li").first()).not.toHaveText(first);
    await pages.getByRole("button", { name: "Newer" }).click();
    await expect(pages).toContainText("Page 1");
    await expect(log.locator("li").first()).toHaveText(first);
    return "Paged forward and back.";
  });
  await s.step("New company's owner opens Activity log", "'Created the company account' by Estapath support", async () => {
    await navTo(ngozi.page, "Activity log");
    const created = ngozi.page.getByRole("list", { name: "Activity log" }).locator("li").filter({ hasText: "Created the company account" });
    await expect(created).toContainText("(Estapath support)");
  });
  await s.step("Platform admin opens Platform log", "Sign-in, the new organisation, the suspension (with reason), reactivation and support views, each naming the organisation", async () => {
    await navTo(page, "Platform log");
    await seeHeading(page, "Platform log");
    await field(page, "Show").selectOption({ label: "Organisations" });
    const log = page.getByRole("list", { name: "Platform log" });
    await expect(log.getByText(`Created ${newOrg}`).first()).toBeVisible();
    await expect(log.getByText(`Suspended ${SEEDED.demoOrg}: “QA walkthrough check”`).first()).toBeVisible();
    await expect(log.getByText(`Reactivated ${SEEDED.demoOrg}`).first()).toBeVisible();
    await expect(log.getByText(`Viewed ${SEEDED.demoOrg}'s team (support access, read-only)`).first()).toBeVisible();
    await s.shot(page, "platform-log");
    await field(page, "Show").selectOption({ label: "Staff sign-ins" });
    await expect(log.getByText("Signed in to the platform console").first()).toBeVisible();
  });
  await ngozi.context.close();
  await demoOwner.context.close();
  await admin.context.close();
});

// ── 7. Real-user behaviour ──────────────────────────────────────────────────

test("7. Real-user behaviour on forms", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "7", "Real-user behaviour on forms");
  const owner = state.owner!;
  const user = await newPerson(browser, testInfo);
  const { page } = user;

  // Sign-up.
  const dbl = newAccount(testInfo, "doubleclick", `QA Double ${ID}`, "Femi");
  await s.step("Sign-up: double-click Create account", "One account; code page; one email", async () => {
    await fillSignUp(page, dbl);
    await button(page, "Create account").dblclick();
    await expect(page).toHaveURL(/\/verify-email/);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const emails = inboxCount(dbl.email);
    expect(emails, "codes sent").toBe(1);
    return `${emails} code email.`;
  });
  await s.step("Code page: double-click Verify email", "Signed in once, no error", async () => {
    const code = (await nextEmail(dbl.email, 0)).code!;
    await field(page, "Code").fill(code);
    await button(page, "Verify email").dblclick();
    await expectNewCompany(page, dbl.firstName);
  });
  await s.step("Back after verifying", "Doesn't show the code form as if unverified, or the user is still signed in", async () => {
    await page.goBack();
    await page.waitForLoadState();
    const url = page.url();
    await page.goto("/dashboard");
    await expectSignedIn(page, dbl.firstName);
    return `Back went to ${new URL(url).pathname}; still signed in.`;
  });
  await signOut(page);

  await s.step("Sign-in: double-click Sign in", "Dashboard, no error", async () => {
    await page.goto("/sign-in");
    await field(page, "Email").fill(owner.email);
    await button(page, "Continue").click();
    await field(page, "Password").fill(owner.password);
    await button(page, "Sign in").dblclick();
    await expectSignedIn(page, owner.firstName);
  });
  await s.step("Back after signing in (fresh browser: open the app → sign in → dashboard)", "Back shows 'You're already signed in. Continue', and Continue returns to the app", async () => {
    const fresh = await newPerson(browser, testInfo);
    await fresh.page.goto("/");
    await signIn(fresh.page, owner.email, owner.password);
    await expectSignedIn(fresh.page, owner.firstName);
    await fresh.page.goBack();
    await expect(fresh.page.getByText("You're already signed in.")).toBeVisible();
    await fresh.page.getByRole("link", { name: "Continue" }).click();
    await expectSignedIn(fresh.page, owner.firstName);
    await fresh.context.close();
  });

  // Invite form.
  await page.goto("/settings/team");
  const twice = qaEmail("dblinvite", testInfo.project.name, ID);
  await s.step("Invite: double-click Send invitation", "One pending invitation and one email; no error", async () => {
    await field(page, "Email").fill(twice);
    await button(page, "Send invitation").dblclick();
    await expect(notice(page)).toContainText(`Invitation sent to ${twice}.`);
    await page.reload();
    await expect(page.locator("li").filter({ hasText: twice })).toHaveCount(1);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(inboxCount(twice), "invitation emails").toBe(1);
  });
  await s.step("Invite: email with spaces and capitals", "Listed in lower case without spaces", async () => {
    const messy = qaEmail("spaces", testInfo.project.name, ID);
    await field(page, "Email").fill(`  ${messy.toUpperCase()}  `);
    await button(page, "Send invitation").click();
    await expect(row(page, messy)).toBeVisible();
  });
  await s.step("Invite: first name of 1,000 characters", "A clear error; nothing sent", async () => {
    await field(page, "Email").fill(qaEmail("longfirst", testInfo.project.name, ID));
    await field(page, "First name (optional)").fill("N".repeat(1000));
    await button(page, "Send invitation").click();
    await expect(page.locator("form p[role=alert]")).toBeVisible();
    return `Shown: "${await page.locator("form p[role=alert]").innerText()}"`;
  });
  await s.step("Invite with the network off, then on", "Offline: 'Network error…'. Online again: sent", async () => {
    const email = qaEmail("offline", testInfo.project.name, ID);
    await field(page, "Email").fill(email);
    await field(page, "First name (optional)").fill("");
    await setOnline(user, false);
    await button(page, "Send invitation").click();
    await expect(page.locator("form p[role=alert]")).toContainText("Network error");
    await setOnline(user, true);
    await button(page, "Send invitation").click();
    await expect(notice(page)).toContainText(`Invitation sent to ${email}.`);
  });

  // Company form.
  await s.step("Company: name with spaces around it", "Saved without the spaces", async () => {
    await navTo(page, "Company");
    await field(page, "Company name").fill(`   ${owner.company}   `);
    await button(page, "Save changes").click();
    await expect(notice(page)).toContainText("Company details saved.");
    await page.reload();
    await expect(field(page, "Company name")).toHaveValue(owner.company);
  });
  await s.step("Company: refresh in the middle of an edit", "Unsaved edit is dropped; the saved name shows; no error", async () => {
    await field(page, "Company name").fill("Half typed");
    await page.reload();
    await expect(field(page, "Company name")).toHaveValue(owner.company);
  });
  await s.step("Company: name of 5,000 characters", "A clear error; name unchanged", async () => {
    await field(page, "Company name").fill("X".repeat(5000));
    await button(page, "Save changes").click();
    await expect(alert(page)).toBeVisible();
    const text = await alert(page).innerText();
    await page.reload();
    await expect(field(page, "Company name")).toHaveValue(owner.company);
    return `Shown: "${text}"`;
  });
  await s.step("Company: save with the network off, then on", "Offline: 'Network error…'. Online: saved", async () => {
    await field(page, "Company name").fill(`${owner.company} Ltd`);
    await setOnline(user, false);
    await button(page, "Save changes").click();
    await expect(alert(page)).toContainText("Network error");
    await setOnline(user, true);
    await button(page, "Save changes").click();
    await expect(notice(page)).toContainText("Company details saved.");
    await field(page, "Company name").fill(owner.company);
    await button(page, "Save changes").click();
    await expect(notice(page)).toContainText("Company details saved.");
  });
  await s.shot(page, "company-after-edits");

  // Sign-up refresh, sign-in offline, forgot password double-click, reset back.
  await signOut(page);
  await s.step("Sign-up: refresh halfway through", "Form comes back empty and still works; no error", async () => {
    await openSignUp(page);
    await field(page, "Company name").fill("Half way");
    await page.reload();
    await expect(button(page, "Create account")).toBeEnabled();
    await expect(field(page, "Company name")).toHaveValue("");
  });
  await s.step("Sign-in with the network off, then on", "Offline: 'Network error…'. Online: dashboard", async () => {
    await page.goto("/sign-in");
    await field(page, "Email").fill(`  ${owner.email}  `);
    await button(page, "Continue").click();
    await field(page, "Password").fill(owner.password);
    await setOnline(user, false);
    await button(page, "Sign in").click();
    await expect(alert(page)).toContainText("Network error");
    await setOnline(user, true);
    await button(page, "Sign in").click();
    await expectSignedIn(page, owner.firstName);
    await signOut(page);
  });
  await s.step("Forgot password: double-click Send code", "Reset page; one code email", async () => {
    const before = inboxCount(owner.email);
    await page.goto("/forgot-password");
    await field(page, "Email").fill(owner.email);
    await button(page, "Send code").dblclick();
    await expect(page).toHaveURL(/\/reset-password/);
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(inboxCount(owner.email) - before, "reset emails").toBe(1);
  });
  await s.step("Reset: wrong confirmation, then Back after a successful reset", "'Passwords do not match.'; after the reset, Back doesn't undo anything and the new password works", async () => {
    const code = (await nextEmail(owner.email, inboxCount(owner.email) - 1)).code!;
    await field(page, "Code").fill(code);
    await field(page, "New password").fill(CHANGED_PASSWORD);
    await field(page, "Confirm new password").fill(`${CHANGED_PASSWORD}x`);
    await button(page, "Change password").click();
    await expect(alert(page)).toContainText("Passwords do not match.");
    await field(page, "Confirm new password").fill(CHANGED_PASSWORD);
    await button(page, "Change password").click();
    await expect(page).toHaveURL(/\/sign-in/);
    await page.goBack();
    await signIn(page, owner.email, CHANGED_PASSWORD);
    await expectSignedIn(page, owner.firstName);
    owner.password = CHANGED_PASSWORD;
  });
  await s.shot(page, "after-reset");
  await user.context.close();
});

// ── 8. Accessibility ────────────────────────────────────────────────────────

test("8. Accessibility", async ({ browser }, testInfo) => {
  const s = new Scenario(testInfo, "8", "Accessibility");
  const owner = state.owner!;
  const password = seedPassword();
  const user = await newPerson(browser, testInfo);
  const { page } = user;

  const check = async (name: string, open: () => Promise<void>) =>
    s.step(`${name}: labels, button names, visible focus`, "Every field labelled, every button named, focus visible on everything reachable with Tab", async () => {
      await open();
      const report = await auditScreen(page);
      const problems = [
        ...report.unlabeled.map((f) => `unlabelled ${f}`),
        ...report.unnamedButtons.map((b) => `unnamed ${b}`),
        ...report.noFocusStyle.map((f) => `no visible focus on ${f}`),
      ];
      expect(problems, problems.join("; ")).toEqual([]);
    });

  await s.step("Sign in with the keyboard only", "Tab to Email, type, Enter; focus moves to Password, type, Enter: dashboard", async () => {
    await page.goto("/sign-in");
    await field(page, "Email").waitFor();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    let guard = 0;
    while (!(await field(page, "Email").evaluate((el) => el === document.activeElement)) && guard < 15) {
      await page.keyboard.press("Tab");
      guard += 1;
    }
    await page.keyboard.type(owner.email);
    // Step-by-step sign-in (UI-M G): Enter goes on, and the password field takes focus.
    await page.keyboard.press("Enter");
    await expect(field(page, "Password")).toBeFocused();
    await page.keyboard.type(owner.password);
    await page.keyboard.press("Enter");
    await expectSignedIn(page, owner.firstName);
    return `Reached Email after ${guard} Tab presses; Enter moved focus to Password.`;
  });
  await s.step("Invite with the keyboard only", "Tab through the invite form, Enter sends it", async () => {
    await navTo(page, "Team");
    await field(page, "Email").focus();
    await page.keyboard.type(qaEmail("keyboard", testInfo.project.name, ID));
    await page.keyboard.press("Enter");
    await expect(notice(page)).toContainText("Invitation sent");
  });
  await s.step("Errors are announced", "An empty sign-in shows its error in a live region (role=alert)", async () => {
    await signOut(page);
    await button(page, "Continue").click();
    await expect(page.locator("p[role=alert]").filter({ visible: true })).toContainText("valid email");
  });

  await check("Sign-up", () => openSignUp(page));
  await check("Code page", async () => {
    await page.goto(`/verify-email?email=${encodeURIComponent(owner.email)}`);
    await field(page, "Code").waitFor();
  });
  await check("Sign-in", async () => {
    await page.goto("/sign-in");
    await field(page, "Email").waitFor();
  });
  await check("Forgot password", async () => {
    await page.goto("/forgot-password");
    await field(page, "Email").waitFor();
  });
  await check("Reset password", async () => {
    await page.goto(`/reset-password?email=${encodeURIComponent(owner.email)}`);
    await field(page, "Code").waitFor();
  });
  await check("Signed-in screens: Home", async () => {
    await signIn(page, owner.email, owner.password);
    await expectSignedIn(page, owner.firstName);
  });
  await check("Team", async () => {
    await navTo(page, "Team");
    await expect(row(page, owner.email)).toBeVisible();
  });
  await check("Company", async () => {
    await navTo(page, "Company");
    await field(page, "Company name").waitFor();
  });
  await check("Support access", async () => {
    await navTo(page, "Support access");
    await seeText(page, "Access you've granted");
  });
  await check("Security", async () => {
    await navTo(page, "Security");
    await button(page, "Sign out of all devices").waitFor();
  });
  await check("Activity log", async () => {
    await navTo(page, "Activity log");
    await page.getByRole("list", { name: "Activity log" }).waitFor();
  });
  await check("Platform login", async () => {
    await signOut(page);
    await page.goto("/platform-admin/login");
    await field(page, "Email").waitFor();
  });
  await check("Platform organisations", async () => {
    await field(page, "Email").fill(SEEDED.platformAdmin);
    await button(page, "Continue").click();
    await field(page, "Password").fill(password);
    await button(page, "Sign in").click();
    await seeHeading(page, "Organisations");
    await expect(page.locator("main li").first()).toBeVisible();
  });
  await check("Platform health", async () => {
    await navTo(page, "Health");
    await seeText(page, "Database");
  });
  await check("Platform support access", async () => {
    await navTo(page, "Support access");
    await seeHeading(page, "Support access");
  });
  await check("Platform log", async () => {
    await navTo(page, "Platform log");
    await page.getByRole("list", { name: "Platform log" }).waitFor();
  });
  await s.shot(page, "platform-health-keyboard");
  await user.context.close();
});

// ── 1b. Expired code (runs last: the code must be over 10 minutes old) ─────

test("1b. Expired code", async ({ browser }, testInfo) => {
  void browser;
  const s = new Scenario(testInfo, "1b", "Sign-up: expired code");
  const expired = state.expired;
  if (!expired) {
    s.gap("Expired code", "Set up in scenario 1", "Setup step failed; nothing to check.");
    return;
  }
  const { person, email, startedAt } = expired;
  await s.step(
    `Wait until the first code is over 10 minutes old (${isPhone(testInfo) ? "phone" : "desktop"} run)`,
    "The code page is still open",
    async () => {
      await waitUntil(startedAt + CODE_TTL_MS + 15_000);
      await expect(person.page).toHaveURL(/\/verify-email/);
      return `Waited until ${Math.round((Date.now() - startedAt) / 60000)} minutes after the code was sent.`;
    }
  );
  await s.step("Enter the expired code", "Refused, saying that a code lasts 10 minutes", async () => {
    const code = (await nextEmail(email, 0)).code!;
    await enterCode(person.page, code);
    await expect(alert(person.page)).toContainText(CODE_REFUSED);
    return `Shown: "${await alert(person.page).innerText()}"`;
  });
  await s.step("Ask for a new code and use it", "Signed in", async () => {
    await button(person.page, "Send a new code").click();
    await expect(notice(person.page)).toContainText(CODE_ASKED);
    const fresh = await nextEmail(email, 1);
    await enterCode(person.page, fresh.code!);
    await lookAroundFirst(person.page);
    await expect(person.page).toHaveURL(/\/dashboard/);
  });
  await s.shot(person.page, "expired-then-verified");
  await person.context.close();
});
