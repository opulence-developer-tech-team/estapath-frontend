import { expect, Page, test } from "@playwright/test";
import { SEEDED, signIn } from "./helpers";

// Doc 18 §B: what a phone fetches ahead, and in which order. The menu's own
// screens come first, the page's other links only when the connection is
// free, and a tap stops everything that hasn't left yet.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface Ahead {
  path: string;
  at: number;
}

// Every request for a page of the app that nobody has tapped for.
const watchAhead = (page: Page) => {
  const seen: Ahead[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.headers()["next-router-prefetch"]) seen.push({ path: url.pathname, at: Date.now() });
  });
  return seen;
};
const BAR = ["/dashboard", "/buyers", "/payments", "/collections"];
const MORE = ["/today", "/performance", "/inspections", "/campaigns", "/imports"];
const isEstatesOwn = (path: string) => path.startsWith("/estates/");
const firstOf = (seen: Ahead[], is: (path: string) => boolean) => seen.findIndex((row) => is(row.path));

test.beforeEach(async ({ page }) => {
  await signIn(page, SEEDED.owner);
  await expect(page).toHaveURL(/\/dashboard/);
});

test("the menu's screens are fetched ahead before the page's own links", async ({ page }) => {
  const seen = watchAhead(page);
  await page.goto("/estates");
  await expect(page.getByRole("list", { name: "Estates" }).filter({ visible: true })).toBeVisible();
  await expect.poll(() => firstOf(seen, isEstatesOwn), { timeout: 40_000 }).toBeGreaterThan(-1);
  const own = firstOf(seen, isEstatesOwn);
  const before = seen.slice(0, own).map((row) => row.path);
  for (const screen of [...BAR, ...MORE]) expect(before, `${screen} comes before the list's links`).toContain(screen);
  // Settings' pages are opened seldom: they aren't paid for on every phone.
  expect(before.filter((path) => path.startsWith("/settings"))).toEqual([]);
});

test("a tap stops what hasn't been asked for yet", async ({ page }) => {
  const seen = watchAhead(page);
  await page.goto("/estates");
  await expect(page.getByRole("list", { name: "Estates" }).filter({ visible: true })).toBeVisible();
  await expect.poll(() => firstOf(seen, (path) => path === "/buyers")).toBeGreaterThan(-1);
  // The new page's answer is held back, so there is time to see what else leaves.
  let letGo = () => {};
  const held = new Promise<void>((resolve) => (letGo = resolve));
  await page.route("**/buyers?*", async (route) => {
    if (!route.request().headers()["next-router-prefetch"]) await held;
    await route.continue().catch(() => undefined);
  });
  await page.getByRole("navigation", { name: "Main" }).filter({ visible: true }).getByRole("link", { name: "Buyers", exact: true }).click();
  const tapped = Date.now();
  await page.waitForTimeout(5_000);
  const after = seen.filter((row) => row.at > tapped + 100).map((row) => row.path);
  letGo();
  await expect(page).toHaveURL(/\/buyers$/);
  await expect(page.getByRole("heading", { level: 1, name: "Buyers" })).toBeVisible();
  expect(after.filter((path) => isEstatesOwn(path))).toEqual([]);
});

// A tap waits for whatever is already on its way. With the bar's four screens
// asked for at once, about 40 KB of their scripts came before the tapped one's.
test("on a slow phone the menu's screens are fetched ahead two at a time, the bar's first", async ({ page }) => {
  // Nothing of the page before may be counted.
  await page.goto("about:blank");
  // Slow 3G, as the speed checks have it.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  const onTheWay = new Set<string>();
  const order: string[] = [];
  let most = 0;
  const pathOf = (url: string) => new URL(url).pathname;
  page.on("request", (request) => {
    if (!request.headers()["next-router-prefetch"]) return;
    const path = pathOf(request.url());
    if (!order.includes(path)) order.push(path);
    onTheWay.add(path);
    most = Math.max(most, onTheWay.size);
  });
  const done = (url: string) => onTheWay.delete(pathOf(url));
  page.on("requestfinished", (request) => done(request.url()));
  page.on("requestfailed", (request) => done(request.url()));
  await page.goto("/estates");
  await expect(page.getByRole("list", { name: "Estates" }).filter({ visible: true })).toBeVisible();
  await expect.poll(() => BAR.every((path) => order.includes(path)), { timeout: 40_000 }).toBe(true);
  expect(most, `at the same time: ${order.join(", ")}`).toBeLessThanOrEqual(2);
  // The two of a pair leave together, so either may be seen first.
  expect([order.slice(0, 2).sort(), order.slice(2, 4).sort()]).toEqual([["/buyers", "/dashboard"], ["/collections", "/payments"]]);
});
