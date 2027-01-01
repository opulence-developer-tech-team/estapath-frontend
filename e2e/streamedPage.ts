import { expect, Locator, Page } from "@playwright/test";

// A page that arrives in pieces (doc 10 §8): the web server's copy of a part
// waits in a hidden holder (<div hidden id="S:…">) for up to 0.3 s before
// React moves it into place ($RV, in the page's own inline script). If
// anything on the page updates in that time, React draws the part itself, and
// for a moment the words are there twice: one shown, one hidden. A person
// only ever sees one. Seen in 1 of 27 loads at full speed, 4 of 20 at a
// quarter of it (1 January 2027).
//
// This holds a page in that moment, every time, for the part that says
// `words`. Call it before the page opens; then `reached()` once it is open.
export const holdWithTwoCopies = async (page: Page, words: string) => {
  await page.addInitScript((text) => {
    type Reveal = (batch: (Node | null)[]) => void;
    const held: (() => void)[] = [];
    let reveal: Reveal | undefined;
    Object.assign(window, { __heldParts: held });
    Object.defineProperty(window, "$RV", {
      configurable: true,
      get: () =>
        reveal &&
        ((batch: (Node | null)[]) => {
          if (batch.some((node) => node?.textContent?.includes(text))) held.push(() => reveal?.(batch));
          else reveal?.(batch);
        }),
      set: (real: Reveal) => (reveal = real),
    });
  }, words);
  const copies = page.getByText(words, { exact: true });
  return {
    reached: async () => {
      await page.waitForFunction(() => (window as unknown as { __heldParts: unknown[] }).__heldParts.length > 0);
      // The update that makes React draw the part itself; until the page's
      // scripts run it does nothing, so it is asked again.
      await expect(async () => {
        await page.evaluate(() => window.history.replaceState(null, "", window.location.href));
        expect(await copies.count()).toBe(2);
      }).toPass({ timeout: 15_000 });
    },
    letGo: async () => {
      await page.evaluate(() => (window as unknown as { __heldParts: (() => void)[] }).__heldParts.splice(0).forEach((go) => go()));
      await expect(copies).toHaveCount(1);
    },
  };
};

// For a page a test types into straight after it opens. Waits until `part`
// is on screen, and is the only one: from then on, one plain locator finds
// one thing. It still fails when the part is missing, or shown twice.
export const arrived = async (part: Locator) => {
  await expect(part.filter({ visible: true })).toBeVisible();
  await expect(part).toHaveCount(1);
};
