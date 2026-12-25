import { describe, expect, it } from "vitest";
import { medianOverLimit, PHONE_RUNS, usableMedians, USABLE_LIMIT_MS, usableOverLimit, UsableRow } from "../../e2e/perf/limits";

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

describe("first-visit usable limits (pageSpeed.spec)", () => {
  it("covers the six server-first screens: 7,300 ms, and 7,600 ms for a buyer", () => {
    expect(USABLE_LIMIT_MS).toEqual({ Dashboard: 7300, Collections: 7300, "Buyers list": 7300, Payments: 7300, "A sale": 7300, "A buyer": 7600 });
  });

  it("passes the measured run", () => {
    expect(usableOverLimit(MEASURED)).toEqual([]);
  });

  // The owner asked to see the check fail: a limit set below a measured
  // value (payments measured 7,092 ms) is reported, so pageSpeed.spec's
  // toEqual([]) fails the run.
  it("fails when a limit is set below a measured value", () => {
    expect(usableOverLimit(MEASURED, { ...USABLE_LIMIT_MS, Payments: 7000 })).toEqual(["Payments: usable 7092 ms, limit 7000 ms"]);
    expect(usableOverLimit(MEASURED, { ...USABLE_LIMIT_MS, "A buyer": 7291 })).toEqual(["A buyer: usable 7292 ms, limit 7291 ms"]);
  });

  it("counts a first visit that never became usable as over", () => {
    expect(usableOverLimit([{ screen: "A sale", visit: "first" }])).toEqual(["A sale: usable never ms, limit 7300 ms"]);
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

  it("is three runs", () => {
    expect(PHONE_RUNS).toBe(3);
  });

  it("takes each screen's median of the three runs", () => {
    expect(usableMedians(CLOSING)).toEqual({ Dashboard: 7109, Collections: 7032, "Buyers list": 7102, Payments: 6985, "A sale": 7063, "A buyer": 7483 });
  });

  it("passes the closing runs 1–3, each of which had a screen over its limit", () => {
    expect(CLOSING.map((one) => usableOverLimit(one).length)).toEqual([2, 1, 1]);
    expect(medianOverLimit(CLOSING)).toEqual([]);
  });

  it("fails when two of the three runs are over: the median is over", () => {
    const slipped = [CLOSING[0], CLOSING[1], run({ Dashboard: 7174, Collections: 7025, "Buyers list": 7350, Payments: 7004, "A sale": 7063, "A buyer": 7483 })];
    expect(medianOverLimit(slipped)).toEqual(["Buyers list: median usable 7350 ms of 7482, 7094, 7350; limit 7300 ms"]);
  });

  it("counts a run that never became usable as over", () => {
    const never = [CLOSING[0], run({ Dashboard: 7109, Collections: 7032, "Buyers list": 7094, Payments: 6963, "A sale": null, "A buyer": 7464 }), run({ Dashboard: 7174, Collections: 7025, "Buyers list": 7102, Payments: 7004, "A sale": null, "A buyer": 7483 })];
    expect(medianOverLimit(never)).toEqual(["A sale: median usable never ms of 7460, never, never; limit 7300 ms"]);
  });

  it("needs exactly three runs", () => {
    expect(medianOverLimit(CLOSING.slice(0, 2))).toEqual(["A speed check is 3 phone runs; got 2."]);
  });
});

