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
  // Decided by the owner on 27 December 2026 (doc 10 §8.16). A limit against
  // getting worse, not the goal: Phase 8 cuts the first visit's JavaScript.
  "Daily list": 7_500,
  // Decided by the owner on 28 December 2026 with the approval of Phase 7,
  // whose five checks had medians of 6,822 to 7,214 ms (doc 10 §8.17). Limits
  // against getting worse, not the goal.
  Performance: 7_500,
  "Performance: Collections": 7_500,
  "Performance: Reps": 7_500,
  "Performance: Sources": 7_500,
  "Performance: AI": 7_500,
  "Behind a figure": 7_500,
  "My figures": 7_500,
  // Decided by the owner on 29 December 2026 with the approval of Phase 7b,
  // whose check had medians of 6,804 to 7,043 ms (doc 10 §8.18). Limits
  // against getting worse, not the goal.
  "Receipt for the buyer": 7_500,
  "A statement": 7_500,
  "Group days": 7_500,
  "A group day": 7_500,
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

// Doc 10 §8: the screens whose content the web server renders with the
// HTML. Each must show its content within the budget on a first visit with a
// fresh session (RUNBOOK §14), on every run.
export const CONTENT_BUDGET_MS = 2_500;
export const SERVER_FIRST_SCREENS: string[] = ["Dashboard", "Collections", "Buyers list", "Payments", "A sale", "A buyer", "Daily list", "Performance", "Performance: Collections", "Performance: Reps", "Performance: Sources", "Performance: AI", "Behind a figure", "My figures", "Receipt for the buyer", "A statement", "Group days", "A group day"];

export interface ContentRow extends UsableRow {
  mainContentMs: number;
  // Noted by the page in the frame itself; reported beside mainContentMs.
  shownMs?: number | null;
}

export interface ContentMiss {
  screen: string;
  run: number;
  mainContentMs: number;
}

// Every first visit over the content budget, with the number of its run.
export const contentMisses = (runs: ContentRow[][]): ContentMiss[] =>
  runs.flatMap((rows, index) =>
    rows
      .filter((row) => row.visit === FIRST_VISIT && SERVER_FIRST_SCREENS.includes(row.screen) && row.mainContentMs > CONTENT_BUDGET_MS)
      .map((row) => ({ screen: row.screen, run: index + 1, mainContentMs: row.mainContentMs }))
  );

// Return visits and in-app taps (26 December 2026, doc 10 §8.14): reported
// as the median of the runs, never passed or failed. One is flagged when its
// median is over REVISIT_MEDIAN_MS or any single run is over
// REVISIT_SINGLE_MS: the report then names the cause, or says it isn't known.
export const REVISIT_MEDIAN_MS = 1_500;
export const REVISIT_SINGLE_MS = 3_000;
export const REVISITS = ["return", "in-app"];

export interface Revisit {
  screen: string;
  visit: string;
  runs: number[];
  medianMs: number;
  needsCause: boolean;
}

export const revisits = (runs: ContentRow[][]): Revisit[] => {
  const found = new Map<string, Revisit>();
  for (const rows of runs) {
    for (const row of rows.filter((one) => REVISITS.includes(one.visit))) {
      const key = `${row.visit}|${row.screen}`;
      const entry = found.get(key) ?? { screen: row.screen, visit: row.visit, runs: [], medianMs: 0, needsCause: false };
      entry.runs.push(row.mainContentMs);
      found.set(key, entry);
    }
  }
  return [...found.values()].map((entry) => {
    const medianMs = [...entry.runs].sort((a, b) => a - b)[Math.floor(entry.runs.length / 2)];
    return { ...entry, medianMs, needsCause: medianMs > REVISIT_MEDIAN_MS || entry.runs.some((ms) => ms > REVISIT_SINGLE_MS) };
  });
};

// The 4G profile (26 December 2026, doc 10 §8.15): the median of the runs'
// first visits per screen, content and usable. A report only: it has no
// limit, and never counts in a slow-3G check.
export interface ProfileMedian {
  screen: string;
  contentMs: number | null;
  usableMs: number | null;
}

const middle = (times: (number | null | undefined)[]) => [...times].map((time) => time ?? null).sort((a, b) => (a ?? Infinity) - (b ?? Infinity))[Math.floor(times.length / 2)] ?? null;

export const profileMedians = (runs: ContentRow[][]): ProfileMedian[] => {
  const screens = [...new Set(runs.flatMap((rows) => rows.filter((row) => row.visit === FIRST_VISIT).map((row) => row.screen)))];
  return screens.map((screen) => {
    const rows = runs.map((run) => run.find((row) => row.visit === FIRST_VISIT && row.screen === screen));
    return { screen, contentMs: middle(rows.map((row) => row?.mainContentMs)), usableMs: middle(rows.map((row) => row?.usableMs)) };
  });
};

// One speed check as written to <label>-check-phone.json.
export interface SpeedCheck {
  label: string;
  // The label of the failed check this one runs again, if it does.
  recheckOf: string | null;
  contentMisses: ContentMiss[];
  mediansOver: string[];
  passed: boolean;
}

// Whether `first` may be run again: only a failed check, and only once.
export const recheckRefused = (first: SpeedCheck): string | null => {
  if (first.passed) return `${first.label} passed; there is nothing to run again.`;
  if (first.recheckOf) return `${first.label} was already the second check of ${first.recheckOf}. A failed check is run again once only: find the cause.`;
  return null;
};

// What a check means, in words. A second check that fails too is a real miss.
export const verdict = (check: SpeedCheck, first?: SpeedCheck): string => {
  if (check.passed) return first ? `${first.label} failed and ${check.label} passed: report both.` : `${check.label} passed.`;
  if (!first) return `${check.label} failed. It may be run again once, in full: PERF_RECHECK_OF=${check.label} with a new PERF_LABEL. Report both.`;
  const again = [...new Set(check.contentMisses.map((miss) => miss.screen))].filter((screen) => first.contentMisses.some((miss) => miss.screen === screen));
  return `${first.label} and ${check.label} both failed: a real miss. Find the cause.${again.length ? ` Over the content limit both times: ${again.join(", ")}.` : ""}`;
};
