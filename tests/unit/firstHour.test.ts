import { describe, expect, it } from "vitest";
import { inOrder, timeBetween } from "@/utils/firstHour";
import { FirstHourMoment } from "@/utils/enum";

// 19 §F2: a new company's first hour, in the staff console.
describe("the first hour", () => {
  const start = "2027-01-01T09:00:00.000Z";
  const later = (minutes: number) => new Date(Date.parse(start) + minutes * 60_000).toISOString();

  it.each([
    [0.3, "Less than a minute"],
    [1, "1 min"],
    [41, "41 min"],
    [59.7, "1 h"],
    [125, "2 h 5 min"],
    [1_440, "1 day"],
    [2 * 1_440 + 185, "2 days 3 h"],
  ])("%s minutes reads as %s", (minutes, words) => {
    expect(timeBetween(start, later(minutes))).toBe(words);
  });

  it("lists what was done in the order it was done, then what wasn't", () => {
    const moments = [
      { moment: FirstHourMoment.Estate, at: later(9) },
      { moment: FirstHourMoment.Plot, at: null },
      { moment: FirstHourMoment.Plan, at: later(4) },
      { moment: FirstHourMoment.Payment, at: null },
    ];
    expect(inOrder(moments).map(({ moment }) => moment)).toEqual([FirstHourMoment.Plan, FirstHourMoment.Estate, FirstHourMoment.Plot, FirstHourMoment.Payment]);
  });
});
