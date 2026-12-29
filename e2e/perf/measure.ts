import { expect, Locator, Page, Request, Response } from "@playwright/test";
import { apiCallsDuring } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { Machine, machineNow } from "./machine";
import { noteFrames, shownSince, watchTap } from "./shown";

// Page speed (11 December, Part B; doc 10 §8 on 14 December): how long a
// screen takes, from asking for it to
// - its content being visible (heading shown, no skeleton or busy list), and
// - its being usable (the scripts have run and a button responds),
// and which API calls it made on the way: those the browser made, and those
// the API's log shows, which include calls made by the web server. Used by
// the walkthrough's page-speed scenario and by `npm run perf:pages`.

export enum Visit {
  // Typed or opened from a link, nothing cached (a new browser).
  First = "first",
  // The same as First, but after more than 15 minutes idle: the access
  // cookie has expired (the browser has dropped it), the refresh cookie is
  // still there.
  ExpiredCookie = "expired-cookie",
  // Opened again in the same browser: the app's scripts are cached.
  Return = "return",
  // Opened from inside the app (the menu or a link): no page load.
  InApp = "in-app",
}

export interface ScreenTiming {
  screen: string;
  visit: Visit;
  // Content visible, in milliseconds: the heading is shown and no skeleton
  // or busy list is left. It says nothing about the scripts having run.
  mainContentMs: number;
  // The same moment, noted by the page in the frame it happened (shown.ts):
  // mainContentMs is found by looking now and then, so it can be later.
  shownMs: number | null;
  // Usable, in milliseconds: the scripts have run and a button responds
  // (More on a phone, the search field on a desktop). Not measured for an
  // in-app tap, where the scripts are already running.
  usableMs: number | null;
  // API calls the browser made while the screen loaded (method and path;
  // ids as ":id").
  apiCalls: string[];
  // Every API call made while the screen loaded, from the API's own log:
  // the browser's and the web server's. Empty when the log wasn't read.
  loggedCalls: string[];
  // Logged calls the browser didn't make: the web server's.
  serverCalls: string[];
  // The same call (same id and query) made more than once while loading.
  duplicates: string[];
  // JavaScript downloaded, in bytes as sent over the network (compressed).
  jsBytes: number;
  // Font files requested while the screen loaded (file names), and the bytes
  // downloaded for them (0 when they came from the cache).
  fonts: string[];
  fontBytes: number;
  // Characters on the screen that fall in a latin-ext face's unicode-range
  // (read from the page's own style sheet), i.e. why latin-ext was needed.
  latinExtChars: string[];
  // The machine just before the screen was opened (doc 10 §8.14).
  machine: Machine;
}

// The characters in the page's text that a latin-ext face covers, read from
// the page's own @font-face rules so the list follows globals.css.
const latinExtCharsOnPage = (page: Page) =>
  page.evaluate(() => {
    const ranges: [number, number][] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue;
      }
      for (const rule of Array.from(rules)) {
        if (!(rule instanceof CSSFontFaceRule) || !rule.style.getPropertyValue("src").includes("latin-ext")) continue;
        for (const part of rule.style.getPropertyValue("unicode-range").split(",")) {
          const [from, to] = part.trim().replace(/^U\+/i, "").split("-");
          ranges.push([parseInt(from, 16), parseInt(to ?? from, 16)]);
        }
      }
    }
    const found = new Set<string>();
    for (const char of document.body.innerText) {
      const code = char.codePointAt(0)!;
      if (ranges.some(([from, to]) => code >= from && code <= to)) found.add(`${char} U+${code.toString(16).toUpperCase().padStart(4, "0")}`);
    }
    return [...found];
  });

const shape = (path: string) => path.replace(/^\/api\/v1/, "").replace(/\/[a-f0-9]{24}(?=\/|$)/g, "/:id");
const exact = (url: string) => {
  const parsed = new URL(url);
  return `${parsed.pathname.replace(/^\/api\/v1/, "")}${parsed.search}`;
};

// The screen's main content: its first heading is shown and no skeleton or
// busy list is left on it.
export const mainContent = async (page: Page, timeoutMs = 90_000) => {
  await expect(page.locator("h1").filter({ visible: true }).first()).toBeVisible({ timeout: timeoutMs });
  await expect(page.locator('[data-testid=skeleton], [aria-busy="true"]:not(button)').filter({ visible: true })).toHaveCount(0, { timeout: timeoutMs });
};

// Waits until a button that needs the scripts responds, by trying it every
// so often: More opens its sheet on a phone; on a desktop a letter typed in
// the search field opens its panel. Before the scripts run, neither does
// anything (and the button is disabled), so this is the moment the screen
// can be used.
export const usable = async (page: Page, timeoutMs = 90_000) => {
  const deadline = Date.now() + timeoutMs;
  const phone = (page.viewportSize()?.width ?? 1280) < 640;
  const tryOnce = async (): Promise<boolean> => {
    if (phone) {
      const more = page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("button", { name: "More", exact: true });
      if (!(await more.count()) || !(await more.isEnabled())) return false;
      await more.click({ timeout: 2_000 }).catch(() => undefined);
      const sheet = page.getByRole("dialog", { name: "More" });
      const opened = await sheet.waitFor({ state: "visible", timeout: 400 }).then(() => true, () => false);
      if (opened) {
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
      }
      return opened;
    }
    const field: Locator = page.getByRole("search").filter({ visible: true }).getByRole("searchbox").first();
    if (!(await field.count()) || !(await field.isEnabled())) return false;
    await field.click({ timeout: 2_000 }).catch(() => undefined);
    await field.pressSequentially("z").catch(() => undefined);
    const panel = page.getByText("Type at least 2 letters or digits.").filter({ visible: true });
    const opened = await panel.first().waitFor({ state: "visible", timeout: 400 }).then(() => true, () => false);
    // Leave the field as it was, and unfocused, for the next try.
    await field.fill("").catch(() => undefined);
    await page.locator("h1").filter({ visible: true }).first().click({ timeout: 2_000 }).catch(() => undefined);
    return opened;
  };
  while (Date.now() < deadline) {
    if (await tryOnce()) return;
    await page.waitForTimeout(150);
  }
  throw new Error("No button responded: the page's scripts never ran.");
};

// Records what one screen load asks for, then measures it.
// `open` answers when it began, on the browser's own clock.
// `signedIn`: a screen inside the app, with its menu (not the public estate
// page), so its usable moment can be measured.
const record = async (page: Page, screen: string, visit: Visit, signedIn: boolean, open: () => Promise<number>, settleMs = 1_500): Promise<ScreenTiming> => {
  const calls: { shape: string; exact: string }[] = [];
  const sizes: Promise<void>[] = [];
  let jsBytes = 0;
  let fontBytes = 0;
  const fonts: string[] = [];
  const onRequest = (request: Request) => {
    // Every request to the API the browser makes (a preload is one too).
    if (request.url().startsWith(WALKTHROUGH.apiUrl) && ["fetch", "xhr", "other"].includes(request.resourceType())) {
      calls.push({ shape: `${request.method()} ${shape(new URL(request.url()).pathname)}`, exact: `${request.method()} ${exact(request.url())}` });
    }
  };
  const onResponse = (response: Response) => {
    const type = response.request().resourceType();
    if (type === "font") fonts.push(new URL(response.url()).pathname.split("/").pop() ?? response.url());
    if (type !== "script" && type !== "font") return;
    sizes.push(
      response
        .finished()
        .then(() => response.request().sizes())
        // A cached file reports no size: nothing was downloaded.
        .then((size) => {
          if (type === "script") jsBytes += Math.max(0, size.responseBodySize);
          else fontBytes += Math.max(0, size.responseBodySize);
        })
        .catch(() => undefined)
    );
  };
  let mainContentMs = 0;
  let shownMs: number | null = null;
  let usableMs: number | null = null;
  let latinExtChars: string[] = [];
  const machine = await machineNow();
  await noteFrames(page);
  const logged = await apiCallsDuring(async () => {
    page.on("request", onRequest);
    page.on("response", onResponse);
    const started = Date.now();
    const from = await open();
    await Promise.all([
      mainContent(page).then(() => void (mainContentMs = Date.now() - started)),
      !signedIn || visit === Visit.InApp ? Promise.resolve() : usable(page).then(() => void (usableMs = Date.now() - started)),
    ]);
    shownMs = await shownSince(page, from);
    // A second fetch of the same data just after the content counts too.
    await page.waitForTimeout(settleMs);
    latinExtChars = await latinExtCharsOnPage(page).catch(() => []);
    page.off("request", onRequest);
    page.off("response", onResponse);
  });
  await Promise.all(sizes);
  const seen = new Map<string, number>();
  for (const call of calls) seen.set(call.exact, (seen.get(call.exact) ?? 0) + 1);
  const loggedCalls = logged
    .map((call) => {
      const [method, path] = call.split(" ");
      return `${method} ${shape(path)}`;
    })
    // Docker's health check, not the page.
    .filter((call) => call !== "GET /health");
  // The web server's calls: what the log shows beyond the browser's.
  const browserLeft = calls.map((call) => call.shape);
  const serverCalls = loggedCalls.filter((call) => {
    const index = browserLeft.indexOf(call);
    if (index < 0) return true;
    browserLeft.splice(index, 1);
    return false;
  });
  return {
    screen,
    visit,
    mainContentMs,
    shownMs,
    usableMs,
    apiCalls: calls.map((call) => call.shape),
    loggedCalls,
    serverCalls,
    duplicates: [...seen].filter(([, count]) => count > 1).map(([call, count]) => `${call} ×${count}`),
    jsBytes,
    fonts,
    fontBytes,
    latinExtChars,
    machine,
  };
};

// A full page load of `path` (a first visit, one with an expired access
// cookie, or a return visit).
export const measureLoad = async (page: Page, screen: string, path: string, visit: Visit.First | Visit.ExpiredCookie | Visit.Return) => {
  // A blank page first, so the timing starts from nothing on screen.
  await page.goto("about:blank");
  return record(page, screen, visit, !path.startsWith("/e/"), async () => {
    await page.goto(path, { waitUntil: "commit" });
    return 0;
  });
};

// Going to `path` from inside the app, as a menu tap or a link does.
export const measureInApp = async (page: Page, screen: string, path: string) =>
  record(page, screen, Visit.InApp, true, async () => {
    const from = await watchTap(page, path);
    await page.evaluate((target) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(target), path);
    // With its query when it has one: two sections of Performance share a path.
    await page.waitForURL((url) => (path.includes("?") ? `${url.pathname}${url.search}` : url.pathname) === path, { timeout: 90_000 });
    return from;
  });
