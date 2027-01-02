import { Page } from "@playwright/test";

// Doc 18 §B step 6: the moment a screen's content shows, noted by the page
// itself in the frame it happens. measure.ts's mainContent looks after 0.1,
// 0.25, 0.5 and 1 second, so it can notice up to a second late. Both figures
// are reported; the limits are still held to mainContent's.
interface Watched {
  shownAt: number;
  watchFor: (path: string) => void;
}

const watchFrames = () => {
  const app = window as unknown as { watched?: Watched };
  if (app.watched) return;
  let wanted = "";
  const isShown = (element: Element) => element.checkVisibility({ visibilityProperty: true });
  const some = (what: string) => [...document.querySelectorAll(what)].some(isShown);
  const watched: Watched = {
    shownAt: 0,
    watchFor: (path) => {
      watched.shownAt = 0;
      wanted = path;
      requestAnimationFrame(look);
    },
  };
  // The same three things mainContent waits for.
  const look = () => {
    const here = !wanted || wanted === (wanted.includes("?") ? `${location.pathname}${location.search}` : location.pathname);
    if (here && some("h1") && !some('[data-testid=skeleton], [aria-busy="true"]:not(button)')) watched.shownAt = performance.now();
    else requestAnimationFrame(look);
  };
  app.watched = watched;
  requestAnimationFrame(look);
};

const ready = new WeakSet<Page>();

// Ready before the screen is opened; the page already open is watched too.
export const noteFrames = async (page: Page) => {
  if (!ready.has(page)) await page.addInitScript(watchFrames);
  ready.add(page);
  await page.evaluate(watchFrames);
};

// Before an in-app tap: the frame `path` shows in, counted from now.
export const watchTap = (page: Page, path: string) =>
  page.evaluate((to) => {
    (window as unknown as { watched: Watched }).watched.watchFor(to);
    return performance.now();
  }, path);

// Milliseconds from `from` on the browser's own clock (0: the page load).
export const shownSince = async (page: Page, from: number) => {
  const at = await page.evaluate(() => (window as unknown as { watched: Watched }).watched.shownAt);
  return at ? Math.round(at - from) : null;
};

// The moment each of these buttons can be used, on the page's own clock:
// Playwright looks about every half second, so a button ready just after a
// look was charged half a second more (doc 19 §G3). Ready before the screen
// is opened.
export const noteButtons = (page: Page, names: string[]) =>
  page.addInitScript((wanted) => {
    const at: Record<string, number> = {};
    (window as unknown as { buttonsAt: Record<string, number> }).buttonsAt = at;
    const look = () => {
      for (const button of document.querySelectorAll("button")) {
        const name = button.textContent?.trim() ?? "";
        if (wanted.includes(name) && !at[name] && !button.disabled && button.checkVisibility({ visibilityProperty: true })) at[name] = performance.now();
      }
      if (Object.keys(at).length < wanted.length) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, names);

export const buttonAt = async (page: Page, name: string) => {
  const at = await page.waitForFunction((wanted) => (window as unknown as { buttonsAt: Record<string, number> }).buttonsAt[wanted], name, { timeout: 90_000 });
  return Math.round((await at.jsonValue())!);
};
