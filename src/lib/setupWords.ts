import { SETUP_WORDS_DAYS, SETUP_WORDS_PREFIX } from "@/constants/setup";

const DAY_MS = 86_400_000;

// Words typed in an unfinished setup step (doc 19 §A3). They are an estate's
// name, plot numbers and prices: never a buyer's details. Storage can be
// missing or refuse (private mode, full): the words then live as long as the
// page, as on every other form.
export const setupWords = {
  name: (userId: string, organizationId: string, step: string) => `${SETUP_WORDS_PREFIX}${userId}:${organizationId}:${step}`,

  read<Words>(name: string, now = Date.now()): Words | null {
    try {
      const saved = JSON.parse(localStorage.getItem(name) ?? "null") as { at: number; words: Words } | null;
      if (!saved) return null;
      if (now - saved.at < SETUP_WORDS_DAYS * DAY_MS) return saved.words;
      localStorage.removeItem(name);
    } catch {
      // Nothing kept.
    }
    return null;
  },

  write(name: string, words: unknown, now = Date.now()) {
    try {
      localStorage.setItem(name, JSON.stringify({ at: now, words }));
    } catch {
      // Kept in the form only.
    }
  },

  forget(name: string) {
    try {
      localStorage.removeItem(name);
    } catch {
      // Nothing was kept.
    }
  },

  // On signing out: everybody's, whoever shared this phone.
  forgetAll() {
    try {
      for (const name of Object.keys(localStorage)) if (name.startsWith(SETUP_WORDS_PREFIX)) localStorage.removeItem(name);
    } catch {
      // Nothing was kept.
    }
  },
};
