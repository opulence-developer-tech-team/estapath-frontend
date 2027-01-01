import { describe, expect, it } from "vitest";
import { ContentRow, contentMisses, medianOverLimit, PHONE_RUNS, profileMedians, recheckRefused, revisits, SERVER_FIRST_SCREENS, SIGNED_OUT_LIMIT_MS, signedOutOver, SpeedCheck, usableMedians, USABLE_LIMIT_MS, usableOverLimit, UsableRow, verdict } from "../../e2e/perf/limits";
import { readVmStat } from "../../e2e/perf/machine";
import { PHONE_4G, runFile } from "../../e2e/perf/perf.config";

// The phone's first visits of run naira-after-1 (24 December 2026, doc 10
// §8.13), as perf:pages measured them: the values the limits were set from.
const MEASURED: UsableRow[] = [
  { screen: "Dashboard", visit: "first", usableMs: 6936 },
  { screen: "Buyers list", visit: "first", usableMs: 7074 },
  { screen: "A buyer", visit: "first", usableMs: 7292 },
  { screen: "A sale", visit: "first", usableMs: 6946 },
  { screen: "Payments", visit: "first", usableMs: 7092 },
  { screen: "Collections", visit: "first", usableMs: 7076 },
  { screen: "Estate page (public)", visit: "first", usableMs: null },
  { screen: "Payments", visit: "return", usableMs: 9999 },
];

// The limits before Phase 8.1, decided by the owner on 24, 27, 28 and 29
// December 2026. The runs below were measured under them, so what the checks
// do with a run is tested with these.
const PHASE_7 = {
  Performance: 7500,
  "Performance: Collections": 7500,
  "Performance: Reps": 7500,
  "Performance: Sources": 7500,
  "Performance: AI": 7500,
  "Behind a figure": 7500,
  "My figures": 7500,
};
const PHASE_7B = { "Receipt for the buyer": 7500, "A statement": 7500, "Group days": 7500, "A group day": 7500 };
const BEFORE: Record<string, number> = { Dashboard: 7300, Collections: 7300, "Buyers list": 7300, Payments: 7300, "A sale": 7300, "A buyer": 7600, "Daily list": 7500, ...PHASE_7, ...PHASE_7B };

// The last value of each limit (30 December 2026, doc 10 §8.19). Lowering a
// limit means lowering it here too; raising one fails.
const LAST: Record<string, number> = {
  Dashboard: 6200,
  Collections: 6000,
  "Buyers list": 6100,
  Payments: 6100,
  "A sale": 6000,
  "A buyer": 6400,
  "Daily list": 6300,
  Performance: 6200,
  "Performance: Collections": 6100,
  "Performance: Reps": 6300,
  "Performance: Sources": 6100,
  "Performance: AI": 6200,
  "Behind a figure": 6000,
  "My figures": 6100,
  "Receipt for the buyer": 6200,
  "A statement": 6200,
  "Group days": 5900,
  "A group day": 6000,
  "Chat review": 6000,
  "Imported messages": 5900,
};

describe("first-visit usable limits (pageSpeed.spec)", () => {
  it("covers every server-first screen, the two chat screens among them", () => {
    expect(Object.keys(USABLE_LIMIT_MS).sort()).toEqual([...SERVER_FIRST_SCREENS].sort());
    expect(SERVER_FIRST_SCREENS).toEqual(expect.arrayContaining(["Chat review", "Imported messages"]));
  });

  // Doc 18 §A4: a limit only ever goes down.
  it("never goes above its last value, nor above the value before Phase 8.1", () => {
    for (const [screen, last] of Object.entries(LAST)) expect(USABLE_LIMIT_MS[screen], screen).toBeLessThanOrEqual(last);
    for (const [screen, before] of Object.entries(BEFORE)) expect(USABLE_LIMIT_MS[screen], screen).toBeLessThan(before);
  });

  // The daily list's medians in Phase 6's three checks were 7,166, 7,173 and
  // 7,170 ms (doc 10 §8.16).
  it("holds the daily list to its own limit", () => {
    expect(usableOverLimit([{ screen: "Daily list", visit: "first", usableMs: 7173 }], BEFORE)).toEqual([]);
    expect(usableOverLimit([{ screen: "Daily list", visit: "first", usableMs: 7501 }], BEFORE)).toEqual(["Daily list: usable 7501 ms, limit 7500 ms"]);
  });

  it("passes the measured run", () => {
    expect(usableOverLimit(MEASURED, BEFORE)).toEqual([]);
  });

  // The owner asked to see the check fail: a limit set below a measured
  // value (payments measured 7,092 ms) is reported, so pageSpeed.spec's
  // toEqual([]) fails the run.
  it("fails when a limit is set below a measured value", () => {
    expect(usableOverLimit(MEASURED, { ...BEFORE, Payments: 7000 })).toEqual(["Payments: usable 7092 ms, limit 7000 ms"]);
    expect(usableOverLimit(MEASURED, { ...BEFORE, "A buyer": 7291 })).toEqual(["A buyer: usable 7292 ms, limit 7291 ms"]);
  });

  it("counts a first visit that never became usable as over", () => {
    expect(usableOverLimit([{ screen: "A sale", visit: "first" }], BEFORE)).toEqual(["A sale: usable never ms, limit 7300 ms"]);
  });

  it("ignores return visits and screens without a limit", () => {
    expect(usableOverLimit([{ screen: "Payments", visit: "return", usableMs: 9000 }, { screen: "Estate page (public)", visit: "first", usableMs: 9000 }])).toEqual([]);
  });
});

// Decision 2.2 (final fixes, 25 December 2026): a speed check is three phone
// runs, and each screen's median is held to its limit. Single runs move by
// up to about 510 ms, so one run over a limit is not a slip; every run is
// still reported, and content within 2.5 s is still checked on every run.
describe("the median of three phone runs is held to the limit (decision 2.2)", () => {
  const run = (usable: Record<string, number | null>): UsableRow[] => Object.entries(usable).map(([screen, usableMs]) => ({ screen, visit: "first", usableMs }));
  // The closing fixes' runs 1–3 (perf-results closing-1…3-phone.json): each went over a limit
  // (run 1 Buyers list and A sale, run 2 Collections, run 3 A buyer).
  const CLOSING = [
    run({ Dashboard: 7090, Collections: 7032, "Buyers list": 7482, Payments: 6985, "A sale": 7460, "A buyer": 7483 }),
    run({ Dashboard: 7109, Collections: 7339, "Buyers list": 7094, Payments: 6963, "A sale": 6966, "A buyer": 7464 }),
    run({ Dashboard: 7174, Collections: 7025, "Buyers list": 7102, Payments: 7004, "A sale": 7063, "A buyer": 7691 }),
  ];

  // Those runs were made before the daily list and the Phase 7 and 7b screens
  // were built, so they are held to the limits of the six screens they measured.
  const LATER = ["Daily list", ...Object.keys(PHASE_7), ...Object.keys(PHASE_7B)];
  const SIX = Object.fromEntries(Object.entries(BEFORE).filter(([screen]) => !LATER.includes(screen)));

  it("is three runs", () => {
    expect(PHONE_RUNS).toBe(3);
  });

  it("takes each screen's median of the three runs", () => {
    expect(usableMedians(CLOSING, SIX)).toEqual({ Dashboard: 7109, Collections: 7032, "Buyers list": 7102, Payments: 6985, "A sale": 7063, "A buyer": 7483 });
  });

  it("passes the closing runs 1–3, each of which had a screen over its limit", () => {
    expect(CLOSING.map((one) => usableOverLimit(one, BEFORE).length)).toEqual([2, 1, 1]);
    expect(medianOverLimit(CLOSING, SIX)).toEqual([]);
  });

  it("fails when two of the three runs are over: the median is over", () => {
    const slipped = [CLOSING[0], CLOSING[1], run({ Dashboard: 7174, Collections: 7025, "Buyers list": 7350, Payments: 7004, "A sale": 7063, "A buyer": 7483 })];
    expect(medianOverLimit(slipped, SIX)).toEqual(["Buyers list: median usable 7350 ms of 7482, 7094, 7350; limit 7300 ms"]);
  });

  it("counts a run that never became usable as over", () => {
    const never = [CLOSING[0], run({ Dashboard: 7109, Collections: 7032, "Buyers list": 7094, Payments: 6963, "A sale": null, "A buyer": 7464 }), run({ Dashboard: 7174, Collections: 7025, "Buyers list": 7102, Payments: 7004, "A sale": null, "A buyer": 7483 })];
    expect(medianOverLimit(never, SIX)).toEqual(["A sale: median usable never ms of 7460, never, never; limit 7300 ms"]);
  });

  it("a check without the daily list or a Phase 7 or 7b screen fails now that they have a limit", () => {
    expect(medianOverLimit(CLOSING, BEFORE)).toEqual(LATER.map((screen) => `${screen}: median usable never ms of never, never, never; limit 7500 ms`));
  });

  it("needs exactly three runs", () => {
    expect(medianOverLimit(CLOSING.slice(0, 2))).toEqual(["A speed check is 3 phone runs; got 2."]);
  });
});

// 26 December 2026 (doc 10 §8.14): what happens when a speed check fails.
describe("a failed speed check", () => {
  const row = (screen: string, visit: string, mainContentMs: number): ContentRow => ({ screen, visit, mainContentMs });
  const check = (over: Partial<SpeedCheck>): SpeedCheck => ({ label: "a", recheckOf: null, contentMisses: [], mediansOver: [], passed: false, ...over });
  const saleMiss = { screen: "A sale", run: 2, mainContentMs: 2760 };

  it("finds every first visit over the content limit, with its run", () => {
    const runs = [[row("A sale", "first", 2400)], [row("A sale", "first", 2760), row("A sale", "return", 2760), row("Estate page (public)", "first", 9000)], [row("A sale", "first", 2500)]];
    expect(contentMisses(runs)).toEqual([saleMiss]);
  });

  it("holds the Phase 7 and 7b screens to the content limit too, and to a usable limit of 7,500 ms", () => {
    for (const screen of Object.keys({ ...PHASE_7, ...PHASE_7B })) {
      expect(contentMisses([[row(screen, "first", 2501)]])).toEqual([{ screen, run: 1, mainContentMs: 2501 }]);
      expect(contentMisses([[row(screen, "first", 2500)]])).toEqual([]);
      expect(usableOverLimit([{ screen, visit: "first", usableMs: 7500 }], BEFORE)).toEqual([]);
      expect(usableOverLimit([{ screen, visit: "first", usableMs: 7501 }], BEFORE)).toEqual([`${screen}: usable 7501 ms, limit 7500 ms`]);
    }
  });

  it("may be run again once: not after a pass, and not a third time", () => {
    expect(recheckRefused(check({ contentMisses: [saleMiss] }))).toBeNull();
    expect(recheckRefused(check({ passed: true }))).toMatch(/nothing to run again/);
    expect(recheckRefused(check({ label: "b", recheckOf: "a" }))).toMatch(/once only: find the cause/);
  });

  it("a second failure is a real miss, naming the screens over the content limit both times", () => {
    const first = check({ contentMisses: [saleMiss] });
    expect(verdict(check({ label: "b", recheckOf: "a", passed: true }), first)).toBe("a failed and b passed: report both.");
    expect(verdict(check({ label: "b", recheckOf: "a", contentMisses: [{ ...saleMiss, run: 1 }] }), first)).toBe("a and b both failed: a real miss. Find the cause. Over the content limit both times: A sale.");
    expect(verdict(check({ label: "b", recheckOf: "a", mediansOver: ["Payments: …"] }), first)).toBe("a and b both failed: a real miss. Find the cause.");
    expect(verdict(first)).toMatch(/may be run again once, in full: PERF_RECHECK_OF=a/);
  });

  it("return visits and in-app taps: the median of the runs, flagged over 1.5 s or when one run is over 3 s", () => {
    const runs = [
      [row("A buyer", "return", 900), row("Payments", "in-app", 1600), row("A sale", "in-app", 800), row("A buyer", "first", 9999)],
      [row("A buyer", "return", 1500), row("Payments", "in-app", 1501), row("A sale", "in-app", 3001)],
      [row("A buyer", "return", 2999), row("Payments", "in-app", 700), row("A sale", "in-app", 810)],
    ];
    expect(revisits(runs)).toEqual([
      { screen: "A buyer", visit: "return", runs: [900, 1500, 2999], medianMs: 1500, needsCause: false },
      { screen: "Payments", visit: "in-app", runs: [1600, 1501, 700], medianMs: 1501, needsCause: true },
      { screen: "A sale", visit: "in-app", runs: [800, 3001, 810], medianMs: 810, needsCause: true },
    ]);
  });

  it("reads macOS's free and available memory", () => {
    const text = "Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:                               6400.\nPages active:                           100000.\nPages inactive:                          64000.\nPages speculative:                         640.\nPages purgeable:                          1280.\n";
    expect(readVmStat(text)).toEqual({ freeMb: 100, availableMb: 1130 });
    expect(readVmStat("nothing")).toBeNull();
  });
});

// Doc 10 §8.15: Chrome's "Fast 4G" profile, a report only.
describe("the 4G profile", () => {
  const run = (content: number, usable: number | null): ContentRow[] => [
    { screen: "Dashboard", visit: "first", mainContentMs: content, usableMs: usable },
    { screen: "Dashboard", visit: "return", mainContentMs: 1, usableMs: 1 },
  ];

  it("gives the median content and usable time of the first visits", () => {
    expect(profileMedians([run(900, 1500), run(700, 1900), run(800, 1700)])).toEqual([{ screen: "Dashboard", contentMs: 800, usableMs: 1700 }]);
  });

  it("a run that never became usable counts as the slowest", () => {
    expect(profileMedians([run(900, null), run(700, 1900), run(800, 1700)])[0].usableMs).toBe(1900);
  });

  it("keeps its files apart from every slow-3G check", () => {
    const slow = [0, 1, 2].map((repeat) => runFile("x", "phone", repeat));
    const fast = [0, 1, 2].map((repeat) => runFile("x", PHONE_4G, repeat));
    expect(new Set([...slow, ...fast, runFile("x", "desktop", 0)]).size).toBe(7);
    for (const file of fast) expect(file).toMatch(/perf-results\/4g\/x-[123]-phone-4g\.json$/);
    for (const file of slow) expect(file).toMatch(/perf-results\/x-[123]-phone\.json$/);
  });
});

// Doc 19 §G3: sign in and sign up.
describe("the signed-out pages", () => {
  const run = (signIn: number, signUp: number, contentMs = 1000) => [
    { screen: "Sign in", contentMs, usableMs: signIn },
    { screen: "Sign up", contentMs, usableMs: signUp },
  ];

  it("holds each to what it was before Part 8.2, plus 300 ms", () => {
    expect(SIGNED_OUT_LIMIT_MS["Sign in"]).toBeLessThanOrEqual(5_800);
    expect(SIGNED_OUT_LIMIT_MS["Sign up"]).toBeLessThanOrEqual(6_200);
  });

  it("judges usable by the median of the three, and content on every run", () => {
    const fine = signedOutOver([run(5500, 5900), run(7000, 5900), run(5600, 5900)]);
    expect(fine).toEqual({ medians: { "Sign in": 5600, "Sign up": 5900 }, usable: [], content: [] });
    expect(signedOutOver([run(5900, 5900), run(7000, 5900), run(5600, 5900)]).usable).toEqual(["Sign in: median usable 5900 ms, limit 5800 ms"]);
    expect(signedOutOver([run(5500, 5900), run(5500, 5900, 2501), run(5500, 5900)]).content).toEqual(["Sign in, run 2: content 2501 ms", "Sign up, run 2: content 2501 ms"]);
  });
});
