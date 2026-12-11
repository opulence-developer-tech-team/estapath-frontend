import { expect, Page, Request, Response } from "@playwright/test";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";

// Page speed (11 December, Part B): how long a screen takes, from asking for
// it to its main content (heading shown, no skeleton or busy list left), and
// which API calls it made on the way. Used by the walkthrough's page-speed
// scenario and by `npm run perf:pages`.

export enum Visit {
  // Typed or opened from a link, nothing cached (a new browser).
  First = "first",
  // Opened again in the same browser: the app's scripts are cached.
  Return = "return",
  // Opened from inside the app (the menu or a link): no page load.
  InApp = "in-app",
}

export interface ScreenTiming {
  screen: string;
  visit: Visit;
  // Time to main content, in milliseconds.
  mainContentMs: number;
  // API calls made while the screen loaded (method and path; ids as ":id").
  apiCalls: string[];
  // The same call (same id and query) made more than once while loading.
  duplicates: string[];
  // JavaScript downloaded, in bytes as sent over the network (compressed).
  jsBytes: number;
}

const shape = (url: string) => new URL(url).pathname.replace(/^\/api\/v1/, "").replace(/\/[a-f0-9]{24}(?=\/|$)/g, "/:id");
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

// Records what one screen load asks for, then measures it.
const record = async (page: Page, screen: string, visit: Visit, open: () => Promise<void>, settleMs = 1_500): Promise<ScreenTiming> => {
  const calls: { shape: string; exact: string }[] = [];
  const sizes: Promise<void>[] = [];
  let jsBytes = 0;
  const onRequest = (request: Request) => {
    if (request.url().startsWith(WALKTHROUGH.apiUrl) && ["fetch", "xhr"].includes(request.resourceType())) {
      calls.push({ shape: `${request.method()} ${shape(request.url())}`, exact: `${request.method()} ${exact(request.url())}` });
    }
  };
  const onResponse = (response: Response) => {
    if (response.request().resourceType() !== "script") return;
    sizes.push(
      response
        .finished()
        .then(() => response.request().sizes())
        // A cached script reports no size: nothing was downloaded.
        .then((size) => void (jsBytes += Math.max(0, size.responseBodySize)))
        .catch(() => undefined)
    );
  };
  page.on("request", onRequest);
  page.on("response", onResponse);
  const started = Date.now();
  await open();
  await mainContent(page);
  const mainContentMs = Date.now() - started;
  // A second fetch of the same data just after the content counts too.
  await page.waitForTimeout(settleMs);
  page.off("request", onRequest);
  page.off("response", onResponse);
  await Promise.all(sizes);
  const seen = new Map<string, number>();
  for (const call of calls) seen.set(call.exact, (seen.get(call.exact) ?? 0) + 1);
  return {
    screen,
    visit,
    mainContentMs,
    apiCalls: calls.map((call) => call.shape),
    duplicates: [...seen].filter(([, count]) => count > 1).map(([call, count]) => `${call} ×${count}`),
    jsBytes,
  };
};

// A full page load of `path` (first or return visit).
export const measureLoad = async (page: Page, screen: string, path: string, visit: Visit.First | Visit.Return) => {
  // A blank page first, so the timing starts from nothing on screen.
  await page.goto("about:blank");
  return record(page, screen, visit, async () => void (await page.goto(path, { waitUntil: "commit" })));
};

// Going to `path` from inside the app, as a menu tap or a link does.
export const measureInApp = async (page: Page, screen: string, path: string) =>
  record(page, screen, Visit.InApp, async () => {
    await page.evaluate((target) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(target), path);
    await page.waitForURL((url) => url.pathname === path.split("?")[0], { timeout: 90_000 });
  });
