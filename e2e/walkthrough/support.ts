import crypto from "crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { Browser, BrowserContext, CDPSession, expect, Locator, Page, Request, TestInfo } from "@playwright/test";
import { WALKTHROUGH } from "./walkthrough.config";
import { A11yReport, Phase, StepRecord, StepStatus } from "./types";
import { saveShot } from "../shotFile";

// ── Accounts ────────────────────────────────────────────────────────────────

// Seeded demo accounts. Their password is SEED_PASSWORD in the backend's
// .env: read here to type into the sign-in form, never printed or saved.
export const SEEDED = {
  owner: "owner@example.com",
  rep: "rep1@example.com",
  rep2: "rep2@example.com",
  owner2: "owner2@example.com",
  platformAdmin: "admin@example.com",
  demoOrg: "Demo Estates Ltd",
  secondOrg: "Second Homes Ltd",
};

export const seedPassword = (): string => {
  const envFile = path.join(WALKTHROUGH.backendPath, ".env");
  const line = fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .find((entry) => entry.startsWith("SEED_PASSWORD="));
  const value = line?.slice("SEED_PASSWORD=".length).trim().replace(/^["']|["']$/g, "");
  if (!value) throw new Error("SEED_PASSWORD is not set in the backend .env; the walkthrough needs the demo accounts.");
  return value;
};

// Passwords for accounts the walkthrough creates (not secrets: test data).
export const NEW_PASSWORD = "Walk!Thr0ugh-2026";
export const CHANGED_PASSWORD = "Chang3d!Walk-2026";

export const runId = () => `${Date.now().toString(36)}`;
export const qaEmail = (scenario: string, project: string, id: string) => `qa+${scenario}-${project}-${id}@example.com`;

// ── Inbox: emails printed by the API's log transport ────────────────────────

export interface InboxEmail {
  to: string;
  subject: string;
  body: string;
  code: string | null;
  link: string | null;
}

// The API's log as text lines. In production mode the API writes JSON lines;
// each one's message is unpacked into the lines it holds.
const readApiLog = (since = "3h") =>
  execFileSync("docker", ["compose", "logs", WALKTHROUGH.apiService, "--no-color", "--no-log-prefix", "--since", since], {
    cwd: WALKTHROUGH.backendPath,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  })
    .split("\n")
    .flatMap((line) => {
      if (!line.startsWith("{")) return [line];
      try {
        return String((JSON.parse(line) as { msg?: string }).msg ?? "").split("\n");
      } catch {
        return [line];
      }
    })
    .join("\n");

const HEADER = /\[email:log\] To (\S+) — (.*)$/;

export const emailsTo = (address: string): InboxEmail[] => {
  const lines = readApiLog().split("\n");
  const emails: InboxEmail[] = [];
  lines.forEach((line, index) => {
    const match = line.match(HEADER);
    if (!match || match[1].toLowerCase() !== address.toLowerCase()) return;
    const body = lines[index + 1] ?? "";
    emails.push({
      to: match[1],
      subject: match[2].trim(),
      body,
      code: body.match(/\b(\d{6})\b/)?.[1] ?? null,
      link: body.match(/<(https?:\/\/[^>]*accept-invite[^>]*)>/)?.[1] ?? null,
    });
  });
  return emails;
};

// Waits for the email after the first `already` ones, like refreshing an inbox.
export const nextEmail = async (address: string, already: number, timeoutMs = 30_000): Promise<InboxEmail> => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const emails = emailsTo(address);
    if (emails.length > already) return emails[emails.length - 1];
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`No new email arrived for ${address}`);
};

export const inboxCount = (address: string) => emailsTo(address).length;

// ── The API's request log (doc 10 §8, requirement C) ────────────────────────

const STARTED = /\[(GET|POST|PATCH|PUT|DELETE)\] (\S+) - started/;

// Every API request made while `run` ran, as "GET /api/v1/dashboard", read
// from the API's own log. It is the only place a call made by the web server
// shows: the browser never sees those. Two marker requests (404s, logged
// like any request) bracket the window, so nothing else may use the API
// meanwhile.
export const apiCallsDuring = async (run: () => Promise<void>): Promise<string[]> => {
  const id = crypto.randomUUID().slice(0, 8);
  const marker = (end: string) => `/api/v1/log-marker/${id}-${end}`;
  const since = new Date(Date.now() - 5_000).toISOString();
  await fetch(`${WALKTHROUGH.apiUrl}${marker("start")}`).catch(() => undefined);
  await run();
  await fetch(`${WALKTHROUGH.apiUrl}${marker("end")}`).catch(() => undefined);
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const lines = readApiLog(since).split("\n");
    const start = lines.findIndex((line) => line.includes(`${marker("start")} - started`));
    const end = lines.findIndex((line) => line.includes(`${marker("end")} - started`));
    if (start >= 0 && end > start) {
      return lines
        .slice(start + 1, end)
        .map((line) => line.match(STARTED))
        .filter((match): match is RegExpMatchArray => Boolean(match))
        .map((match) => `${match[1]} ${match[2]}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("The API log markers never appeared; is the stack's API service running?");
};

// The web server's "[server data]" lines since `since` (an ISO time): one per
// screen read, "server data used" or "fallback" with the reason, screen,
// path and status (doc 10 §8.5). Docker's own prefix is left out.
export const webServerLines = (since: string): string[] =>
  execFileSync("docker", ["compose", "logs", WALKTHROUGH.webService, "--no-color", "--no-log-prefix", "--since", since], {
    cwd: WALKTHROUGH.backendPath,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  })
    .split("\n")
    .filter((line) => line.includes("[server data]"));

// Every line the web server logged since `since`, for the checks that it
// logs no cookie, token or personal data.
export const webServerLog = (since: string): string =>
  execFileSync("docker", ["compose", "logs", WALKTHROUGH.webService, "--no-color", "--no-log-prefix", "--since", since], {
    cwd: WALKTHROUGH.backendPath,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });

// The API calls a browser page makes, as "GET /dashboard" (no /api/v1, no query).
export const browserApiCalls = (page: Page) => {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(WALKTHROUGH.apiUrl)) return;
    calls.push(`${request.method()} ${new URL(request.url()).pathname.replace(/^\/api\/v1/, "")}`);
  });
  return calls;
};

// apiCallsDuring's lines in the same shape ("GET /dashboard", no query).
export const callShape = (line: string) => line.replace(/ \/api\/v1/, " ").replace(/\?.*$/, "");

// The API calls a screen makes while it opens, with the time each took as
// the browser saw it (on the phone pass, through slow 3G). Since doc 10 §8
// (24 December) the six main screens are read by the web server instead,
// which the browser never sees: those calls are counted from the API's own
// log and listed as "(web server)", with the time until the screen showed.
export const timedScreen = async (page: Page, open: () => Promise<void>, waitFor = /./) => {
  const seen: string[] = [];
  const onDone = (request: Request) => {
    if (!request.url().startsWith(WALKTHROUGH.apiUrl) || request.method() === "OPTIONS") return;
    const url = new URL(request.url());
    const timing = request.timing();
    const path = url.pathname.replace("/api/v1", "").replace(/[a-f0-9]{24}/g, ":id");
    seen.push(`${request.method()} ${path} ${Math.round(timing.responseEnd)} ms`);
  };
  page.on("requestfinished", onDone);
  const browserSaw = () => seen.some((line) => waitFor.test(line));
  const started = Date.now();
  let shown = 0;
  const logged = await apiCallsDuring(async () => {
    await open();
    shown = Date.now() - started;
    // A search waits out its pause in typing, and on slow 3G the answer can
    // land after the screen already shows a match: give the browser's call
    // time to finish (a web-server read is already in the log).
    await expect.poll(browserSaw, { timeout: 5_000 }).toBe(true).catch(() => undefined);
    await page.waitForTimeout(1500);
  });
  page.off("requestfinished", onDone);
  // The browser's calls are in the API log too: what is left over is the web server's.
  const fromBrowser = seen.map((line) => line.replace(/ \d+ ms$/, ""));
  const fromServer: string[] = [];
  for (const call of logged.map(callShape).map((line) => line.replace(/[a-f0-9]{24}/g, ":id"))) {
    const index = fromBrowser.indexOf(call);
    if (index >= 0) fromBrowser.splice(index, 1);
    // Docker's health checks and the markers are not the screen's.
    else if (!call.includes("/log-marker/") && call !== "GET /health") fromServer.push(`${call} (web server)`);
  }
  expect(browserSaw() || fromServer.some((line) => waitFor.test(line))).toBe(true);
  return [...seen, ...fromServer, `on screen after ${(shown / 1000).toFixed(1)} s`].join("; ");
};

// ── Browsers ────────────────────────────────────────────────────────────────

export const isPhone = (testInfo: TestInfo) => testInfo.project.name.startsWith("phone");

// Slow 3G on every page of the phone pass, including second browsers (Fast
// 4G on the speed check's 4G profile).
const networks = new WeakMap<Page, CDPSession>();

export const throttle = async (page: Page, testInfo: TestInfo) => {
  if (!isPhone(testInfo)) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...(testInfo.project.name.startsWith("phone-4g") ? WALKTHROUGH.fast4g : WALKTHROUGH.slow3g) });
  networks.set(page, cdp);
  // Close the DevTools session with its page: left open, the network events
  // of every page in a 50-minute phone pass filled the runner's memory (P3-S7).
  page.once("close", () => void cdp.detach().catch(() => undefined));
};

// Drops or restores the connection. On the phone pass the slow-3G setting
// controls the network, so "offline" has to go through it too.
export const setOnline = async (person: Person, online: boolean) => {
  await person.context.setOffline(!online);
  const cdp = networks.get(person.page);
  if (cdp) await cdp.send("Network.emulateNetworkConditions", { offline: !online, ...WALKTHROUGH.slow3g });
};

export interface Person {
  context: BrowserContext;
  page: Page;
}

// A separate browser (its own cookies), e.g. a second device or another user.
// The pages people have open, so a failed step can show what each one saw.
const openPages = new Set<Page>();

export const newPerson = async (browser: Browser, testInfo: TestInfo, storageState?: string | object): Promise<Person> => {
  const { viewport, hasTouch, userAgent, deviceScaleFactor } = testInfo.project.use;
  const context = await browser.newContext({
    baseURL: WALKTHROUGH.appUrl,
    viewport,
    hasTouch,
    userAgent,
    deviceScaleFactor,
    ...(storageState && { storageState: storageState as never }),
  });
  const page = await context.newPage();
  openPages.add(page);
  page.on("close", () => openPages.delete(page));
  await throttle(page, testInfo);
  page.on("dialog", (dialog) => (dialog.type() === "prompt" ? dialog.accept("QA walkthrough check") : dialog.accept()));
  return { context, page };
};

// Where each person lands after signing in (Phase 6, doc 15 §3): a sales rep
// on Today, everyone else on the dashboard. Strict both ways.
const REPS = [SEEDED.rep, SEEDED.rep2];
export const homeAddress = (isRep: boolean) => (isRep ? /\/today$/ : /\/dashboard/);
export const homeOf = (email: string) => homeAddress(REPS.includes(email));
// Part 8.2: a new company's Owner starts in setup, and can look around first.
export const lookAroundFirst = async (page: Page) => {
  await expect(page).toHaveURL(/\/setup$/, { timeout: 60_000 });
  await page.getByRole("link", { name: "Look around first" }).filter({ visible: true }).click();
};
// Part 8.2: an invited rep sees the tour over Today, once.
export const skipTour = async (page: Page) => {
  const skip = page.getByRole("button", { name: "Skip", exact: true }).filter({ visible: true });
  await skip.click({ timeout: 60_000 });
  await expect(skip).toHaveCount(0);
};

// The app's menu (UI-M): navTo opens a menu page (through More on a phone);
// menuLabels lists every page the menu offers.
export { openMenu as navTo, menuLabels, openMainAction } from "../helpers";

// The form error and success messages on the screen the user is looking at
// (Next keeps visited pages mounted but hidden).
export const alert = (page: Page) => page.locator("p[role=alert]").filter({ visible: true }).first();
// UI-M: on the five UI-M screens a success message is a snackbar.
export const notice = (page: Page) => page.locator("p[role=status], [data-testid=snackbar]").filter({ visible: true }).first();

// Each request the scripts send themselves asks for a connection of its own.
// A kept one is closed by the server once it has been idle for some seconds,
// and a request sent at that moment is lost ("socket hang up", step 81.3 of
// 30 December 2026). Not a retry: a server that really fails still fails.
export const OWN_CONNECTION = { Connection: "close" };

// API calls with a person's own cookies, for attack checks only (another
// company's IDs, a rep calling Owner/Admin endpoints). Writes carry the
// app's Origin, as a browser on the app would.
export const apiAs = (person: Person) => ({
  get: (url: string) => person.context.request.get(`${WALKTHROUGH.apiUrl}/api/v1${url}`, { headers: OWN_CONNECTION }),
  write: (method: "post" | "patch" | "delete", url: string, data?: unknown) =>
    person.context.request[method](`${WALKTHROUGH.apiUrl}/api/v1${url}`, {
      // Like the web app: every write carries its own Idempotency-Key (A1).
      headers: { ...OWN_CONNECTION, Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json", ...(method !== "delete" && { "Idempotency-Key": crypto.randomUUID() }) },
      ...(data !== undefined && { data }),
    }),
});

// ── Recording ───────────────────────────────────────────────────────────────

// One results file per project and phase, so each phase's spec starts its
// own afresh and the report writes each phase's document.
export const resultsFile = (project: string, phase: Phase) => path.join(WALKTHROUGH.resultsDir, `${project}-phase-${phase}.json`);

export const readResults = (project: string, phase: Phase): StepRecord[] => {
  try {
    return JSON.parse(fs.readFileSync(resultsFile(project, phase), "utf8")) as StepRecord[];
  } catch {
    return [];
  }
};

export const resetResults = (project: string, phase: Phase = 1) => {
  fs.mkdirSync(WALKTHROUGH.resultsDir, { recursive: true });
  fs.writeFileSync(resultsFile(project, phase), "[]");
};

const save = (record: StepRecord) => {
  fs.mkdirSync(WALKTHROUGH.resultsDir, { recursive: true });
  const all = readResults(record.project, record.phase);
  all.push(record);
  fs.writeFileSync(resultsFile(record.project, record.phase), JSON.stringify(all, null, 2));
};

const firstLine = (error: unknown) =>
  String(error instanceof Error ? error.message : error)
    .replace(/\u001b\[[0-9;]*m/g, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(" ")
    .slice(0, 300);

// One scenario: numbered steps with expected and actual results, and a
// screenshot of the end state.
export class Scenario {
  private count = 0;

  constructor(
    private readonly testInfo: TestInfo,
    private readonly id: string,
    private readonly title: string,
    private readonly phase: Phase = 1
  ) {}

  private get project() {
    return this.testInfo.project.name;
  }

  // Runs a step. A failed step is recorded and the scenario carries on, so
  // one bug doesn't hide the rest; `critical` steps stop the scenario.
  async step(name: string, expected: string, run: () => Promise<string | void>, options: { critical?: boolean } = {}) {
    this.count += 1;
    const ref = `${this.id}.${this.count}`;
    const started = Date.now();
    try {
      const actual = (await run()) || "As expected.";
      save(this.record(ref, name, expected, actual, StepStatus.Pass, started));
      return true;
    } catch (error) {
      save(this.record(ref, name, expected, firstLine(error), StepStatus.Fail, started));
      await this.failureShots(ref);
      if (options.critical) throw error;
      return false;
    }
  }

  // What every open page showed when a step failed, kept with the test's
  // output (test-results/, not the QA report).
  private async failureShots(ref: string) {
    let index = 0;
    for (const page of openPages) {
      index += 1;
      await page.screenshot({ path: this.testInfo.outputPath(`failed-${ref}-${index}.png`), fullPage: true, timeout: 10_000 }).catch(() => undefined);
    }
  }

  // A step that can't be done through the screens because no screen exists.
  gap(name: string, expected: string, actual: string) {
    this.count += 1;
    save(this.record(`${this.id}.${this.count}`, name, expected, actual, StepStatus.Gap, Date.now()));
  }

  // Screenshot of the end state. Codes and passwords are masked.
  async shot(page: Page, name: string, extraMask: Locator[] = []) {
    // WebP (closing correction 2.4): these are committed with the report.
    const file = path.join(WALKTHROUGH.screenshotsDir, `phase-${this.phase}`, this.project, `${this.id}-${name}.webp`);
    const png = await page.screenshot({
      fullPage: true,
      mask: [page.locator('input[type="password"], input[name="otp"], input[autocomplete="one-time-code"]'), ...extraMask],
    });
    await saveShot(png, file);
    const all = readResults(this.project, this.phase);
    const last = [...all].reverse().find((record) => record.scenario === this.id);
    if (last) {
      last.screenshot = path.relative(WALKTHROUGH.qaDir, file);
      fs.writeFileSync(resultsFile(this.project, this.phase), JSON.stringify(all, null, 2));
    }
  }

  private record(ref: string, name: string, expected: string, actual: string, status: StepStatus, started: number): StepRecord {
    return {
      phase: this.phase,
      project: this.project,
      scenario: this.id,
      scenarioTitle: this.title,
      ref,
      step: name,
      expected,
      actual,
      status,
      seconds: Math.round((Date.now() - started) / 100) / 10,
    };
  }
}

// ── Small waits that read like a user looking at the screen ─────────────────

export const seeText = (page: Page, text: string | RegExp) => expect(page.getByText(text).first()).toBeVisible();
export const seeHeading = (page: Page, name: string | RegExp) =>
  expect(page.getByRole("heading", { name }).first()).toBeVisible();

// ── Accessibility ───────────────────────────────────────────────────────────

// Labels on every field, names on every button, and a visible focus style
// on everything reachable with Tab.
export const auditScreen = async (page: Page): Promise<A11yReport> => {
  const labels = await page.evaluate(() => {
    const visible = (el: Element) => !!(el as HTMLElement).offsetParent || (el as HTMLElement).getClientRects().length > 0;
    const describe = (el: Element) => `${el.tagName.toLowerCase()}${el.getAttribute("name") ? `[name=${el.getAttribute("name")}]` : ""}`;
    const unlabeled = [...document.querySelectorAll("input, select, textarea")]
      .filter(visible)
      .filter((el) => {
        const input = el as HTMLInputElement;
        return !(input.labels && input.labels.length) && !input.getAttribute("aria-label") && !input.getAttribute("aria-labelledby");
      })
      .map(describe);
    const unnamedButtons = [...document.querySelectorAll("button, a[href]")]
      .filter(visible)
      .filter((el) => !(el.textContent ?? "").trim() && !el.getAttribute("aria-label"))
      .map(describe);
    return { unlabeled, unnamedButtons };
  });

  const noFocusStyle: string[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  for (let i = 0; i < 25; i += 1) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      const ring = style.boxShadow && style.boxShadow !== "none";
      const text = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || el.tagName).trim().slice(0, 30);
      return { key: `${el.tagName.toLowerCase()} "${text}"`, visible: outline || !!ring };
    });
    if (!info) break;
    if (!info.visible && !noFocusStyle.includes(info.key)) noFocusStyle.push(info.key);
  }
  return { ...labels, noFocusStyle };
};


// The dashboard's greeting (P3-UI): "Good morning, Tunde", or afternoon or
// evening by the organisation's clock.
export { greeting } from "../helpers";
