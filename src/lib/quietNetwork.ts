// How long nothing may have arrived before the connection counts as free: on
// slow 3G one round trip is 0.4 s, and a screen fetched ahead takes two (its
// page, then its scripts).
export const QUIET_MS = 1_000;

/** Calls `then` once the page has loaded and nothing has arrived for QUIET_MS. Returns how to give up waiting. */
export const whenQuiet = (then: () => void): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    clearTimeout(timer);
    // Not while the page itself is still coming: ask again a little later.
    timer = setTimeout(() => (document.readyState === "complete" ? then() : wait()), QUIET_MS);
  };
  const seen = typeof PerformanceObserver === "undefined" ? null : new PerformanceObserver(wait);
  seen?.observe({ type: "resource" });
  wait();
  return () => {
    clearTimeout(timer);
    seen?.disconnect();
  };
};
