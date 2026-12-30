// How long nothing may have arrived before the connection counts as free: on
// slow 3G one round trip is 0.4 s, and a screen fetched ahead takes two (its
// page, then its scripts).
export const QUIET_MS = 1_000;
const LEAST_QUIET_MS = 100;
const ROUND_TRIPS = 2.5;

// The wait for this connection: two and a half of its round trips, as the page
// itself took them, so a computer on a good line isn't made to wait like a
// phone on slow 3G. When the browser can't say, it is the longest.
export const quietMs = (firstAnswerMs?: number) => (firstAnswerMs === undefined || !(firstAnswerMs > 0) ? QUIET_MS : Math.min(QUIET_MS, Math.max(LEAST_QUIET_MS, Math.round(firstAnswerMs * ROUND_TRIPS))));

const firstAnswerMs = () => {
  const [page] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return page && page.responseStart - page.requestStart;
};

/** Calls `then` once the page has loaded and nothing has arrived for a while (`quietMs`). Returns how to give up waiting. */
export const whenQuiet = (then: () => void): (() => void) => {
  const quiet = quietMs(firstAnswerMs());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Not while the page itself is still coming: ask again a little later.
      if (document.readyState !== "complete") return wait();
      // Once only: a wait that went on listening would call again after the
      // next answer, and every screen fetched ahead would start two more.
      giveUp();
      then();
    }, quiet);
  };
  const seen = typeof PerformanceObserver === "undefined" ? null : new PerformanceObserver(wait);
  const giveUp = () => {
    clearTimeout(timer);
    seen?.disconnect();
  };
  seen?.observe({ type: "resource" });
  wait();
  return giveUp;
};
