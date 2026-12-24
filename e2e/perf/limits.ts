// Limits on first-visit "usable" time on the phone profile (slow 3G),
// decided by the owner on 24 December 2026 (doc 10 §8.13).
//
// These are limits against getting worse, NOT the goal. The goal is still
// the time before design C (6,537–7,081 ms); the way there is cutting the
// first visit's JavaScript, measured on staging in Phase 8. The slowest
// runs after the "₦" fix were 7,092 ms (payments) and 7,377 ms (a buyer):
// each limit sits a little above them, so normal spread passes and a real
// slip fails pageSpeed.spec.
//
// No other file imports Playwright from here, so the check can be unit
// tested (tests/unit/perfLimits.test.ts).
export const USABLE_LIMIT_MS: Record<string, number> = {
  Dashboard: 7_300,
  Collections: 7_300,
  "Buyers list": 7_300,
  Payments: 7_300,
  "A sale": 7_300,
  "A buyer": 7_600,
};

export const FIRST_VISIT = "first";

export interface UsableRow {
  screen: string;
  visit: string;
  usableMs?: number | null;
}

// Each screen over its limit on a first visit, in words; a first visit with
// no "usable" time at all counts as over (the screen never became usable).
export const usableOverLimit = (rows: UsableRow[], limits: Record<string, number> = USABLE_LIMIT_MS): string[] =>
  rows
    .filter((row) => row.visit === FIRST_VISIT && limits[row.screen] !== undefined)
    .filter((row) => row.usableMs === undefined || row.usableMs === null || row.usableMs > limits[row.screen])
    .map((row) => `${row.screen}: usable ${row.usableMs ?? "never"} ms, limit ${limits[row.screen]} ms`);
