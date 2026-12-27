import { describe, expect, it } from "vitest";
import { metricFilters, metricListPage, performancePage, rowsPath, sectionPath } from "@/constants/metrics";
import { METRICS } from "@/resources/metrics";
import { changeWords, choiceFor, datesFor, duration, periodName } from "@/utils/metrics";
import { ChangeTone, FigureUnit, MetricKey, PerformanceSection, PeriodChoice } from "@/utils/enum";

// Phase 7 (16 §2.1, §3, §9.2).
const TODAY = "2026-08-20";
const EN = "en-NG";

it("every figure has its name and its meaning in words", () => {
  for (const key of Object.values(MetricKey)) {
    expect(METRICS[key]?.label, key).toBeTruthy();
    expect(METRICS[key].definition.length, key).toBeGreaterThan(0);
    for (const line of METRICS[key].definition) expect(line, key).toMatch(/^[A-Z].*\.$/);
  }
});

describe("dates", () => {
  it.each([
    [PeriodChoice.ThisMonth, undefined, undefined],
    [PeriodChoice.LastMonth, "2026-07-01", "2026-07-31"],
    [PeriodChoice.Last3Months, "2026-06-01", TODAY],
    [PeriodChoice.ThisYear, "2026-01-01", TODAY],
  ])("%s", (choice, from, to) => {
    expect(datesFor(choice, TODAY)).toEqual(from ? { from, to } : {});
    expect(choiceFor(from ?? "2026-08-01", to ?? TODAY, TODAY)).toBe(choice);
  });
  it("anything else is chosen dates", () => {
    expect(choiceFor("2026-08-05", "2026-08-14", TODAY)).toBe(PeriodChoice.Custom);
    expect(datesFor(PeriodChoice.LastMonth, "2026-01-15")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });
  it.each([
    ["2026-07-01", "2026-07-31", "July 2026", "July"],
    ["2026-08-01", TODAY, "1–20 August 2026", "1–20 August"],
    ["2026-07-26", "2026-08-04", "26 July – 4 August 2026", "26 July – 4 August"],
    ["2025-12-20", "2026-01-05", "20 December 2025 – 5 January 2026", "20 December 2025 – 5 January 2026"],
    ["2025-01-01", "2025-08-20", "1 January – 20 August 2025", "1 January – 20 August 2025"],
    ["2026-08-19", "2026-08-19", "19 August 2026", "19 August"],
  ])("%s to %s", (from, to, long, short) => {
    expect(periodName(from, to, TODAY, EN)).toBe(long);
    expect(periodName(from, to, TODAY, EN, true)).toBe(short);
  });
});

it("a length of time", () => {
  expect([0, 45, 60, 240, 320, 1440, 3000].map(duration)).toEqual(["0 min", "45 min", "1 h", "4 h", "5 h 20 min", "1 day", "2 days 2 h"]);
});

// The comparisons 16 §13.7 spells out, and which way is good.
describe("comparisons in words", () => {
  const say = (metric: MetricKey, unit: FigureUnit, difference: number | undefined, earlier = "May") =>
    changeWords(metric, { value: 1, earlier: 1, difference }, unit, earlier, "NGN", EN);
  it.each([
    [MetricKey.Enquiries, FigureUnit.Count, -2, "2 fewer than May", ChangeTone.Bad],
    [MetricKey.Qualified, FigureUnit.Count, 0, "The same as May", ChangeTone.Neutral],
    [MetricKey.FirstContact, FigureUnit.Minutes, -280, "Faster by 4 h 40 min than May", ChangeTone.Good],
    [MetricKey.FirstContact, FigureUnit.Minutes, 40, "Slower by 40 min than May", ChangeTone.Bad],
    [MetricKey.SalesValue, FigureUnit.Money, 100_000_000, "₦1,000,000 more than May", ChangeTone.Good],
    [MetricKey.SalesValue, FigureUnit.Money, -100_000_000, "₦1,000,000 less than May", ChangeTone.Bad],
    [MetricKey.SalesCancelled, FigureUnit.Count, 3, "3 more than May", ChangeTone.Neutral],
  ])("%s %s %s", (metric, unit, difference, text, tone) => {
    expect(say(metric, unit, difference)).toMatchObject({ text, tone });
  });
  it("says nothing when there is nothing to compare with", () => {
    expect(say(MetricKey.Enquiries, FigureUnit.Count, undefined)).toBeNull();
  });
});

it("addresses keep the dates and the person, and drop anything else", () => {
  const person = "a".repeat(24);
  const read = (values: Record<string, string>) => metricFilters((key) => values[key]);
  expect(read({ from: "2026-07-01", to: "2026-07-31", person })).toEqual({ from: "2026-07-01", to: "2026-07-31", person });
  expect(read({ from: "x' or 1", to: "../../a", person: "someone" })).toEqual({});
  const filters = { from: "2026-07-01", to: "2026-07-31", person };
  expect(sectionPath(PerformanceSection.Sales, filters)).toBe(`/metrics/sales?from=2026-07-01&to=2026-07-31&userId=${person}`);
  expect(rowsPath(MetricKey.Enquiries, {}, 2)).toBe("/metrics/rows?metric=enquiries&page=2");
  expect(performancePage(PerformanceSection.Sales)).toBe("/performance");
  expect(metricListPage(MetricKey.Purchases, filters)).toBe(`/performance/list?metric=purchases&from=2026-07-01&to=2026-07-31&person=${person}`);
});
