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

// Decision 2.2 (final fixes, 25 December 2026): a speed check is three
// phone runs, and the median of each screen is held to its limit. Single
// runs move by up to about 510 ms (the closing fixes' six runs), so one run
// over a limit is not a slip: the median of three is. Every run is still
// reported; content within 2.5 s is still checked on every run.
export const PHONE_RUNS = 3;

const firstVisit = (rows: UsableRow[], screen: string) => {
  const row = rows.find((one) => one.visit === FIRST_VISIT && one.screen === screen);
  return row?.usableMs ?? null;
};

// The median of the runs per screen with a limit; a run that never became
// usable counts as slower than any time (null when it is the median).
export const usableMedians = (runs: UsableRow[][], limits: Record<string, number> = USABLE_LIMIT_MS): Record<string, number | null> =>
  Object.fromEntries(
    Object.keys(limits).map((screen) => {
      const times = runs.map((rows) => firstVisit(rows, screen)).sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
      return [screen, times[Math.floor(times.length / 2)]];
    })
  );

// Each screen whose median is over its limit, in words, with every run.
export const medianOverLimit = (runs: UsableRow[][], limits: Record<string, number> = USABLE_LIMIT_MS): string[] => {
  if (runs.length !== PHONE_RUNS) return [`A speed check is ${PHONE_RUNS} phone runs; got ${runs.length}.`];
  const medians = usableMedians(runs, limits);
  return Object.entries(limits)
    .filter(([screen, limit]) => medians[screen] === null || medians[screen]! > limit)
    .map(([screen, limit]) => `${screen}: median usable ${medians[screen] ?? "never"} ms of ${runs.map((rows) => firstVisit(rows, screen) ?? "never").join(", ")}; limit ${limit} ms`);
};

