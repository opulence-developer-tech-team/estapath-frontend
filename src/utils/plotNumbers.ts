import { PastedPlot, PlotDoubt, PlotNumbers, PlotPart } from "@/types/plotNumbers";
import { PastedPlotProblem, PlotNumberProblem } from "@/utils/enum";
import { toMinorUnits } from "@/utils/money";

// Doc 19 §A4 and correction 8: plot numbers as a person writes them, read
// the same way every time, and shown before anything is saved.

// Mirrors MANY_UNITS_MAX in estapath-backend/src/unit/constants.ts.
export const MANY_UNITS_MAX = 500;
const LABEL_MAX = 40;

// "Block 2 Plot 07B" → "Block 2 Plot ", "07", "B": the last number counts.
const NUMBERED = /^(.*?)(\d{1,9})([^\d]*)$/;
// "to", a long dash, dots, or a hyphen with a space on each side.
const CLEAR_RANGE = /^(.*?\d[^\d\s.…–—]*)\s*(?:\bto\b|(?<=\d)to(?=\s*\S)|–|—|…|\.{2,3}|\s-\s)\s*(.+)$/i;
// "1-20", "A1-30", "A1-A30": a hyphen right between two numbers.
const BARE_HYPHEN = /^(.*\d)-([^\d\s-]*-?\d+)$/;

const split = (text: string) => {
  const match = NUMBERED.exec(text);
  return match && { before: match[1], digits: match[2], after: match[3] };
};
// "Plot A-" and "plot a" are the same: letters and digits only, any case.
const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

type Range = { from: string; to: string; labels: string[] } | { kind: PlotNumberProblem };

const readRange = (left: string, right: string): Range => {
  const start = split(left);
  const end = split(right);
  if (!start || !end) return { kind: PlotNumberProblem.NoNumbers };
  // "A-1 to 30": the second number takes the first one's letters.
  const sameBefore = bare(end.before) === "" || bare(end.before) === bare(start.before);
  const sameAfter = bare(end.after) === "" || bare(end.after) === bare(start.after);
  if (!sameBefore || !sameAfter) return { kind: PlotNumberProblem.AcrossLetters };
  const [first, last] = [Number(start.digits), Number(end.digits)];
  if (last < first) return { kind: PlotNumberProblem.Backwards };
  // Zeros are kept as typed: the first number's length decides.
  const label = (number: number) => `${start.before}${String(number).padStart(start.digits.length, "0")}${start.after}`;
  // Never builds more than it can save, whatever was typed.
  const labels = Array.from({ length: Math.min(last - first + 1, MANY_UNITS_MAX + 1) }, (_, index) => label(first + index));
  return { from: label(first), to: label(last), labels };
};

const rangeSize = (from: string, to: string) => Number(split(to)!.digits) - Number(split(from)!.digits) + 1;

// `ones`: the doubtful pieces the person said are one plot each.
export const readPlotNumbers = (text: string, ones: string[] = []): PlotNumbers => {
  const labels: string[] = [];
  const parts: PlotPart[] = [];
  const doubts: PlotDoubt[] = [];
  let problem: PlotNumbers["problem"] = null;
  const fail = (kind: PlotNumberProblem, piece: string, count?: number) => (problem ??= { kind, text: piece, count });
  const addOne = (label: string) => {
    labels.push(label);
    parts.push({ from: label, count: 1 });
  };
  const addRange = ({ from, to, labels: all }: Exclude<Range, { kind: PlotNumberProblem }>) => {
    labels.push(...all);
    const count = rangeSize(from, to);
    parts.push(count === 1 ? { from, count } : { from, to, count });
  };

  const pieces = text
    .split(/[,;\n\r\t]+|\s+(?:and|&)\s+/i)
    .map((piece) => piece.trim().replace(/\s+/g, " "))
    .filter(Boolean);

  for (const piece of pieces) {
    const clear = CLEAR_RANGE.exec(piece);
    if (clear || /\sto\s/i.test(piece)) {
      const range: Range = clear ? readRange(clear[1], clear[2]) : { kind: PlotNumberProblem.NoNumbers };
      if ("kind" in range) fail(range.kind, piece);
      else addRange(range);
      continue;
    }
    const hyphen = BARE_HYPHEN.exec(piece);
    const range = hyphen && readRange(hyphen[1], hyphen[2]);
    // "A1-B30" can only be one plot's name; "A1-A30" can only be a range.
    const named = hyphen && /[\p{L}]/u.test(hyphen[2]);
    if (!range || ("kind" in range && range.kind !== PlotNumberProblem.Backwards)) {
      addOne(piece);
      continue;
    }
    if ("kind" in range) {
      // "20-1" runs backwards, unless it is block 20, plot 1.
      if (ones.includes(piece)) addOne(piece);
      else fail(PlotNumberProblem.Backwards, piece);
      doubts.push({ text: piece, from: hyphen![1], to: hyphen![2], count: 0, asOne: ones.includes(piece) });
      continue;
    }
    if (named) {
      addRange(range);
      continue;
    }
    const asOne = ones.includes(piece);
    doubts.push({ text: piece, from: range.from, to: range.to, count: rangeSize(range.from, range.to), asOne });
    if (asOne) addOne(piece);
    else addRange(range);
  }

  const total = parts.reduce((sum, part) => sum + part.count, 0);
  const tooLong = labels.find((label) => label.length > LABEL_MAX);
  if (tooLong) fail(PlotNumberProblem.TooLong, tooLong);
  if (total > MANY_UNITS_MAX) fail(PlotNumberProblem.TooMany, text.trim(), total);
  const twice = firstTwice(labels);
  if (twice) fail(PlotNumberProblem.Twice, twice);
  return { labels, parts, problem, doubts };
};

// The first number that is in the list twice, in any letter case.
export const firstTwice = (labels: string[]): string | null => {
  const seen = new Set<string>();
  for (const label of labels) {
    const key = label.toLowerCase();
    if (seen.has(key)) return label;
    seen.add(key);
  }
  return null;
};

// "500 sqm" → 500, "1,200.5" → 1200.5.
const readSize = (text: string) => {
  const match = /^(\d[\d,]*(?:\.\d+)?)\s*\D*\d?$/.exec(text.trim());
  const value = match ? Number(match[1].replace(/,/g, "")) : NaN;
  return value > 0 ? value : null;
};
// "₦15,000,000", "NGN 15,000,000.00", "N15000000".
const readPrice = (text: string, currency: string) => {
  const minor = toMinorUnits(text.trim().replace(/^[^\d.,-]+/, "").replace(/\s*[\p{L}\p{Sc}]+$/u, ""), currency);
  return minor || null;
};

const HEADINGS = [/plot|unit|number|^no\.?$|house|label/i, /size|sqm|m²|area/i, /price|amount|cost|value/i];

// Rows copied from Excel or Google Sheets: number, size, price, with a tab
// between them. A heading row is used for the order, and never saved.
export const readPastedPlots = (text: string, currency: string): PastedPlot[] => {
  const lines = text.split(/\r?\n/).map((line, index) => ({ line: index + 1, text: line, cells: line.split("\t").map((cell) => cell.trim()) }));
  const filled = lines.filter(({ cells }) => cells.some(Boolean));
  let order = [0, 1, 2];
  const head = filled[0]?.cells ?? [];
  if (head.length && !head.some((cell) => readPrice(cell, currency) !== null && /\d{3}/.test(cell))) {
    const found = HEADINGS.map((heading) => head.findIndex((cell) => heading.test(cell)));
    if (found[2] >= 0 || found[1] >= 0) {
      order = found.map((at, index) => (at < 0 ? index : at));
      filled.shift();
    }
  }
  const seen = new Set<string>();
  return filled.map(({ line, text: raw, cells }) => {
    const label = (cells[order[0]] ?? "").replace(/\s+/g, " ");
    const sizeValue = readSize(cells[order[1]] ?? "");
    const priceMinor = readPrice(cells[order[2]] ?? "", currency);
    const key = label.toLowerCase();
    const problem =
      !label || label.length > LABEL_MAX
        ? PastedPlotProblem.NoNumber
        : sizeValue === null
          ? PastedPlotProblem.BadSize
          : priceMinor === null
            ? PastedPlotProblem.BadPrice
            : seen.has(key)
              ? PastedPlotProblem.Twice
              : null;
    if (key) seen.add(key);
    return { line, label, sizeValue, priceMinor, problem, text: raw.trim() };
  });
};
