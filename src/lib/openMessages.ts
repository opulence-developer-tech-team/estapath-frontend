import { OPEN_MESSAGES_KEY, QUESTION_DAYS } from "@/constants/today";
import { KeptMessage } from "@/types/today";

// The phone's own copy of messages opened and not answered for (15 §8.2).
// Written before the link opens, because a phone often closes the page while
// WhatsApp is open. Taken away on answering and on signing out. A browser
// that refuses storage only loses this second copy: the server has the first.
const readAll = (): KeptMessage[] => {
  try {
    const kept = JSON.parse(localStorage.getItem(OPEN_MESSAGES_KEY) ?? "[]") as KeptMessage[];
    const since = Date.now() - QUESTION_DAYS * 86_400_000;
    return Array.isArray(kept) ? kept.filter((row) => Date.parse(row.openedAt) > since) : [];
  } catch {
    return [];
  }
};
const writeAll = (rows: KeptMessage[]) => {
  try {
    if (rows.length) localStorage.setItem(OPEN_MESSAGES_KEY, JSON.stringify(rows));
    else localStorage.removeItem(OPEN_MESSAGES_KEY);
  } catch {
    // Private mode, or full.
  }
};

export const openMessages = {
  // Only this person's: a phone can be shared.
  of: (userId: string) => readAll().filter((row) => row.userId === userId),
  find: (key: string) => readAll().find((row) => row.key === key),
  // One open question per buyer and person.
  keep: (message: KeptMessage) => writeAll([message, ...readAll().filter((row) => row.key !== message.key && !(row.userId === message.userId && row.buyer.id === message.buyer.id))]),
  forget: (key: string) => writeAll(readAll().filter((row) => row.key !== key)),
  // Whoever used this phone: a removed buyer goes from all of them.
  buyerIds: () => [...new Set(readAll().map((row) => row.buyer.id))],
  forgetBuyers: (ids: string[]) => writeAll(readAll().filter((row) => !ids.includes(row.buyer.id))),
  clear: () => writeAll([]),
  // "Opened" still on its way to the server: the answer waits for it, so it
  // can't arrive after the answer and ask again.
  telling: new Map<string, Promise<unknown>>(),
};
