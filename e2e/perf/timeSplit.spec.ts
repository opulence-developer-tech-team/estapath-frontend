import fs from "node:fs";
import path from "node:path";
import { Browser, BrowserContext, expect, Page, Request, test, TestInfo } from "@playwright/test";
import { SEEDED, seedPassword, throttle } from "../walkthrough/support";
import { WALKTHROUGH } from "../walkthrough/walkthrough.config";
import { mainContent, usable } from "./measure";
import { PERF } from "./perf.config";
import { perfScreens, PerfScreen } from "./screens";

// Doc 18 §A: where the time of a visit goes, on a phone. For each way of
// opening a screen, every request in order (when it was asked for, when its
// answer began and ended, its size), how long the browser's one thread was
// busy, and the moment the page's buttons came alive. A report: no limit.
//
//   PERF_LABEL=x npm run perf:pages -- --project=phone-time-split
//   PERF_CPU=4   the processor four times slower, as a cheap phone's is
//   PERF_ONLY="A buyer,Chat review"   those screens only
const ROUNDS = Number(process.env.PERF_ROUNDS || 3);
const CPU = Number(process.env.PERF_CPU || 1);
const ONLY = process.env.PERF_ONLY?.split(",");
const HOME = { screen: "Estates", path: "/estates" };

enum Way {
  First = "first visit",
  Return = "return visit",
  Tap = "first tap",
  SecondTap = "second tap",
}

interface Asked {
  what: string;
  type: string;
  from: number;
  firstByte: number;
  end: number;
  kb: number;
}

interface Split {
  screen: string;
  way: Way;
  contentMs: number;
  usableMs: number | null;
  // The page's own buttons work (More is no longer disabled), to the frame.
  aliveMs: number | null;
  // The last of the page's scripts is here.
  scriptsMs: number;
  scriptKb: number;
  documentMs: number;
  // Tasks over 50 ms, which hold everything else up.
  busyMs: number;
  asked: Asked[];
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const shortName = (url: string) => {
  const { pathname, searchParams } = new URL(url);
  const name = pathname.replace(/^\/api\/v1/, "api ").replace(/^\/_next\/static\/(chunks|css|media)\//, "").replace(/[a-f0-9]{24}/g, ":id");
  return searchParams.has("_rsc") ? `${name} (page data)` : name;
};

// Kept by the page itself, so nothing is measured through Playwright's polling.
const watchPage = (context: BrowserContext) =>
  context.addInitScript(() => {
    const kept = { busy: 0, alive: 0 };
    (window as unknown as { kept: typeof kept }).kept = kept;
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => (kept.busy += entry.duration))).observe({ type: "longtask", buffered: true });
    const look = () => {
      const more = [...document.querySelectorAll<HTMLButtonElement>('nav[aria-label="Main"] button')].find((button) => button.textContent?.trim() === "More");
      if (more && !more.disabled) kept.alive = performance.now();
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
const keptBy = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { kept: { busy: number; alive: number } }).kept }));

const signedIn = async (browser: Browser, testInfo: TestInfo, email = SEEDED.owner) => {
  const { viewport, hasTouch, baseURL } = testInfo.project.use;
  const context = await browser.newContext({ baseURL, viewport, hasTouch });
  const res = await context.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email, password: seedPassword() } });
  expect(res.status(), "sign in").toBe(200);
  await watchPage(context);
  const page = await context.newPage();
  await throttle(page, testInfo);
  if (CPU > 1) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: CPU });
  return { context, page };
};

const split = async (page: Page, screen: string, way: Way, open: () => Promise<unknown>): Promise<Split> => {
  const isLoad = way === Way.First || way === Way.Return;
  const requests: Request[] = [];
  const onRequest = (request: Request) => void requests.push(request);
  const before = isLoad ? { busy: 0 } : await keptBy(page);
  page.on("request", onRequest);
  const started = Date.now();
  await open();
  let contentMs = 0;
  let usableMs: number | null = null;
  await Promise.all([mainContent(page).then(() => void (contentMs = Date.now() - started)), isLoad ? usable(page).then(() => void (usableMs = Date.now() - started)) : undefined]);
  await page.waitForTimeout(1_000);
  page.off("request", onRequest);
  const kept = await keptBy(page);
  const asked: Asked[] = [];
  for (const request of requests) {
    const timing = request.timing();
    // Not finished, or answered by the browser itself.
    if (timing.responseEnd < 0) continue;
    const from = timing.startTime - started;
    const sizes = await request.sizes().catch(() => null);
    asked.push({ what: shortName(request.url()), type: request.resourceType(), from: Math.round(from), firstByte: Math.round(from + Math.max(0, timing.responseStart)), end: Math.round(from + timing.responseEnd), kb: Math.round(Math.max(0, sizes?.responseBodySize ?? 0) / 102.4) / 10 });
  }
  // What Next fetches ahead for other pages, after this one is ready, is not this visit.
  const ready = Math.max(contentMs, usableMs ?? 0);
  const scripts = asked.filter((row) => row.type === "script" && row.from < ready);
  return {
    screen,
    way,
    contentMs,
    usableMs,
    aliveMs: isLoad ? Math.round(kept.alive) : null,
    scriptsMs: Math.max(0, ...scripts.map((row) => row.end).filter((end) => end <= ready)),
    scriptKb: Math.round(scripts.reduce((sum, row) => sum + row.kb, 0) * 10) / 10,
    documentMs: asked.find((row) => row.type === "document")?.end ?? 0,
    busyMs: Math.round(kept.busy - before.busy),
    asked: asked.filter((row) => row.from < ready).sort((a, b) => a.from - b.from),
  };
};

const go = (page: Page, target: string) =>
  page.evaluate((to) => (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(to), target);
const arrived = (page: Page, target: string) => page.waitForURL((url) => (target.includes("?") ? `${url.pathname}${url.search}` : url.pathname) === target, { timeout: 90_000 });

const taps = async (page: Page, { screen, path: url }: PerfScreen) => {
  await page.goto(HOME.path);
  const home = page.getByRole("list", { name: HOME.screen }).filter({ visible: true });
  await expect(home).toBeVisible({ timeout: 90_000 });
  await usable(page);
  // What is fetched ahead for the menu is done with.
  await page.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
  const tap = (way: Way) =>
    split(page, screen, way, async () => {
      await go(page, url);
      await arrived(page, url);
    });
  const first = await tap(Way.Tap);
  await page.goBack();
  await expect(home).toBeVisible({ timeout: 90_000 });
  return [first, await tap(Way.SecondTap)];
};

test("where the time of a visit goes", async ({ page, browser }, testInfo) => {
  test.setTimeout(90 * 60_000);
  const owner = await page.request.post(`${WALKTHROUGH.apiUrl}/api/v1/auth/login`, { headers: { Origin: WALKTHROUGH.appUrl, "Content-Type": "application/json" }, data: { email: SEEDED.owner, password: seedPassword() } });
  expect(owner.status()).toBe(200);
  const screens = (await perfScreens(page)).filter((row) => !row.path.startsWith("/e/") && (!ONLY || ONLY.includes(row.screen)));
  const rows: Split[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    for (const screen of screens) {
      const load = (on: Page) => on.goto(screen.path, { waitUntil: "commit" });
      const fresh = await signedIn(browser, testInfo, screen.email);
      await fresh.page.goto("about:blank");
      rows.push(await split(fresh.page, screen.screen, Way.First, () => load(fresh.page)));
      await fresh.page.goto("about:blank");
      rows.push(await split(fresh.page, screen.screen, Way.Return, () => load(fresh.page)));
      await fresh.context.close();
      const tapping = await signedIn(browser, testInfo, screen.email);
      rows.push(...(await taps(tapping.page, screen)));
      await tapping.context.close();
    }
  }
  fs.mkdirSync(PERF.outDir, { recursive: true });
  fs.writeFileSync(path.join(PERF.outDir, `${PERF.label}-time-split.json`), JSON.stringify({ cpu: CPU, rounds: ROUNDS, rows }, null, 2));
  for (const { screen } of screens) {
    for (const way of Object.values(Way)) {
      const mine = rows.filter((row) => row.screen === screen && row.way === way);
      const mid = (of: (row: Split) => number | null) => String(Math.round(median(mine.map((row) => of(row) ?? 0)))).padStart(6);
      console.log(`${screen.padEnd(24)} ${way.padEnd(13)} document ${mid((row) => row.documentMs)}  scripts here ${mid((row) => row.scriptsMs)}  alive ${mid((row) => row.aliveMs)}  usable ${mid((row) => row.usableMs)}  content ${mid((row) => row.contentMs)}  busy ${mid((row) => row.busyMs)}  ${mid((row) => row.scriptKb)} KB`);
    }
  }
});
