import { expect, Locator, Page } from "@playwright/test";

// A person's speed (doc 19 §F1), for the timed first hour. The same figures
// timed the app before Part 8.2 (19 §A1), so the two can be compared.
// Nobody searches, doubts or makes a mistake here: it isn't a real person.
const LETTER_MS = 400; // 30 words a minute on a phone
const FIND_MS = 1_350; // to find the next field or button
const LOOK_MS = 3_000; // at each new screen
const EMAIL_MS = 15_000; // to open the email with the code

export const atAPersonsSpeed = (page: Page) => {
  const find = () => page.waitForTimeout(FIND_MS);
  let filled = 0;
  return {
    filled: () => filled,
    look: () => page.waitForTimeout(LOOK_MS),
    openEmail: () => page.waitForTimeout(EMAIL_MS),
    tap: async (target: Locator) => {
      await find();
      await target.click();
    },
    type: async (target: Locator, words: string) => {
      await find();
      await target.click();
      await target.press("ControlOrMeta+a");
      await target.pressSequentially(words, { delay: LETTER_MS });
      filled += 1;
    },
    // A list: find it, open it, and the line in it.
    choose: async (target: Locator, option: Parameters<Locator["selectOption"]>[0]) => {
      await find();
      await expect(target).toBeEnabled();
      await find();
      await target.selectOption(option);
      filled += 1;
    },
  };
};
