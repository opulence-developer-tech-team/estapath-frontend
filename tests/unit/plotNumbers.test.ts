import { describe, expect, it } from "vitest";
import { MANY_UNITS_MAX, readPastedPlots, readPlotNumbers } from "@/utils/plotNumbers";
import { PastedPlotProblem, PlotNumberProblem } from "@/utils/enum";

const labels = (text: string, ones?: string[]) => {
  const read = readPlotNumbers(text, ones);
  expect(read.problem, text).toBeNull();
  return read.labels;
};
const short = (text: string, ones?: string[]) => {
  const all = labels(text, ones);
  return all.length > 3 ? `${all[0]}…${all.at(-1)} (${all.length})` : all.join(" ");
};

// Doc 19 §A4, correction 8: forty ways to write plot numbers.
describe("plot numbers as a person writes them", () => {
  const WAYS: [string, string][] = [
    ["A-1 to A-30", "A-1…A-30 (30)"],
    ["a-1 TO a-30", "a-1…a-30 (30)"],
    ["A-1 to 30", "A-1…A-30 (30)"],
    ["A-1 to a-30", "A-1…A-30 (30)"],
    ["A1 to A30", "A1…A30 (30)"],
    ["A1 to A-30", "A1…A30 (30)"],
    ["A-1 – A-30", "A-1…A-30 (30)"],
    ["A-1—A-30", "A-1…A-30 (30)"],
    ["A-1 - A-30", "A-1…A-30 (30)"],
    ["A-1...A-30", "A-1…A-30 (30)"],
    ["A1-A30", "A1…A30 (30)"],
    ["A-1-A-30", "A-1…A-30 (30)"],
    ["1 to 20", "1…20 (20)"],
    ["1to20", "1…20 (20)"],
    ["1 - 20", "1…20 (20)"],
    ["1-20", "1…20 (20)"],
    // Zeros are kept as typed.
    ["A-01 to A-30", "A-01…A-30 (30)"],
    ["A-001 to A-120", "A-001…A-120 (120)"],
    ["001 to 9", "001…009 (9)"],
    ["A-09 to A-11", "A-09 A-10 A-11"],
    ["A-98 to A-101", "A-98…A-101 (4)"],
    // Words, spaces and letters after the number.
    ["Plot 1 to Plot 20", "Plot 1…Plot 20 (20)"],
    ["Plot 1 to 20", "Plot 1…Plot 20 (20)"],
    ["Block 2 Plot 1 to Block 2 Plot 10", "Block 2 Plot 1…Block 2 Plot 10 (10)"],
    ["Block 2/1 to Block 2/10", "Block 2/1…Block 2/10 (10)"],
    ["1A to 3A", "1A 2A 3A"],
    ["A-5 to A-5", "A-5"],
    // Lists.
    ["A-31, A-35, B-2", "A-31 A-35 B-2"],
    ["A-31;A-35", "A-31 A-35"],
    ["A-31\nA-35", "A-31 A-35"],
    ["A-1 and A-2", "A-1 A-2"],
    ["A-1, A-2 & A-3", "A-1 A-2 A-3"],
    ["A-1 to A-3, B-1 to B-3", "A-1…B-3 (6)"],
    [" A-1 ,, A-2, ", "A-1 A-2"],
    // One plot, whatever its name.
    ["A-12", "A-12"],
    ["A - 12", "A - 12"],
    ["12B", "12B"],
    ["Corner plot", "Corner plot"],
    ["A1-B30", "A1-B30"],
    ["Tower 1", "Tower 1"],
  ];
  it.each(WAYS)("%j", (typed, expected) => expect(short(typed)).toBe(expected));
  it("has forty of them", () => expect(WAYS.length).toBeGreaterThanOrEqual(40));

  it("1-20 is twenty plots, says so, and is one plot when told", () => {
    expect(readPlotNumbers("1-20").doubts).toEqual([{ text: "1-20", from: "1", to: "20", count: 20, asOne: false }]);
    expect(labels("1-20", ["1-20"])).toEqual(["1-20"]);
    expect(readPlotNumbers("1-20", ["1-20"]).doubts[0].asOne).toBe(true);
    expect(readPlotNumbers("A1-30").doubts).toMatchObject([{ text: "A1-30", from: "A1", to: "A30", count: 30 }]);
    // Never in doubt.
    for (const text of ["1 to 20", "1 - 20", "A1-A30", "A-12", "A-1 to A-30"]) expect(readPlotNumbers(text).doubts, text).toEqual([]);
  });

  it("20-1 runs backwards, unless it is one plot", () => {
    const read = readPlotNumbers("20-1");
    expect(read.problem).toMatchObject({ kind: PlotNumberProblem.Backwards, text: "20-1" });
    expect(read.doubts).toMatchObject([{ text: "20-1", asOne: false }]);
    expect(labels("20-1", ["20-1"])).toEqual(["20-1"]);
  });

  const REFUSED: [string, PlotNumberProblem][] = [
    ["A-1 to B-30", PlotNumberProblem.AcrossLetters],
    ["Block 1 Plot 1 to Block 2 Plot 9", PlotNumberProblem.AcrossLetters],
    ["1A to 3B", PlotNumberProblem.AcrossLetters],
    ["A-30 to A-1", PlotNumberProblem.Backwards],
    ["30 to 1", PlotNumberProblem.Backwards],
    ["A to Z", PlotNumberProblem.NoNumbers],
    ["A-1 to the end", PlotNumberProblem.NoNumbers],
    ["A-1, B-1, a-1", PlotNumberProblem.Twice],
    ["A-1 to A-30, A-7", PlotNumberProblem.Twice],
    ["1 to 501", PlotNumberProblem.TooMany],
    ["1 to 999999999", PlotNumberProblem.TooMany],
    ["x".repeat(41), PlotNumberProblem.TooLong],
  ];
  it.each(REFUSED)("refuses %j", (typed, kind) => expect(readPlotNumbers(typed).problem?.kind).toBe(kind));

  it("says how many were typed when it is too many, and never builds them all", () => {
    const read = readPlotNumbers("1 to 999999999");
    expect(read.problem).toMatchObject({ count: 999_999_999 });
    expect(read.labels.length).toBe(MANY_UNITS_MAX + 1);
    expect(labels("1 to 500").length).toBe(500);
  });

  it("nothing typed is nothing, without a complaint", () => expect(readPlotNumbers(" , \n")).toEqual({ labels: [], parts: [], problem: null, doubts: [] }));

  it("nonsense never breaks it", () => {
    for (const text of ["-", "to", " to ", "1-", "-1", "--", "1--2", "1-2-3", "…", "\u0000", "<img src=x onerror=alert(1)>", "🙂 1 to 🙂 3", "1 to 2 to 3", "a".repeat(5000)]) expect(() => readPlotNumbers(text), text).not.toThrow();
  });
});

describe("rows copied from Excel", () => {
  const rows = (text: string) => readPastedPlots(text, "NGN");

  it("reads number, size and price, as Excel copies them", () => {
    expect(rows("A-01\t500\t15,000,000\r\nA-02\t500 sqm\t₦15,500,000.50\nB 3\t1,200\tNGN 22000000\n")).toMatchObject([
      { line: 1, label: "A-01", sizeValue: 500, priceMinor: 1_500_000_000, problem: null },
      { line: 2, label: "A-02", sizeValue: 500, priceMinor: 1_550_000_050, problem: null },
      { line: 3, label: "B 3", sizeValue: 1200, priceMinor: 2_200_000_000, problem: null },
    ]);
  });

  it("uses a heading row for the order, and doesn't save it", () => {
    expect(rows("Price\tPlot No\tSize (sqm)\n15000000\tA-1\t500")).toMatchObject([{ line: 2, label: "A-1", sizeValue: 500, priceMinor: 1_500_000_000 }]);
    expect(rows("Plot\tSize\tPrice\nA-1\t500\t15000000").length).toBe(1);
  });

  it("says what is wrong with a row, by its line", () => {
    expect(rows("A-1\t500\t15000000\n\nA-2\tbig\t15000000\nA-3\t500\tfifteen million\n\t500\t15000000\na-1\t500\t15000000\nA-5\t500\t0\nA-6").map(({ line, problem }) => [line, problem])).toEqual([
      [1, null],
      [3, PastedPlotProblem.BadSize],
      [4, PastedPlotProblem.BadPrice],
      [5, PastedPlotProblem.NoNumber],
      [6, PastedPlotProblem.Twice],
      [7, PastedPlotProblem.BadPrice],
      [8, PastedPlotProblem.BadSize],
    ]);
  });

  it("nothing pasted is nothing; nonsense is refused, not read", () => {
    expect(rows(" \n\n")).toEqual([]);
    expect(rows("hello there").every((row) => row.problem)).toBe(true);
    expect(rows("A-1\t-500\t-15000000")[0].problem).toBe(PastedPlotProblem.BadSize);
    expect(rows("A-1\t500\t-15000000")[0].problem).toBe(PastedPlotProblem.BadPrice);
  });
});
