// Doc 10 §8.11 B: server data is for the first paint only, used once. Each
// server read carries a new token; once a screen has used a token in this
// tab, the same data (Back to a screen whose answer Next kept, or a screen
// shown again) is never used again: the screen reads in the browser.
// Browser only: on the web server nothing is recorded, so every render there
// sees the token as unused (one request's render, no state between users).
const used = new Set<string>();

export const isUnused = (token: string | undefined) => Boolean(token) && !used.has(token!);

// True the first time a token is claimed in this tab, then never again.
export const claimToken = (token: string | undefined) => {
  if (typeof window === "undefined" || !token || used.has(token)) return false;
  used.add(token);
  return true;
};
