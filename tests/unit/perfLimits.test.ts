import { describe, expect, it } from "vitest";
import { USABLE_LIMIT_MS, usableOverLimit, UsableRow } from "../../e2e/perf/limits";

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
