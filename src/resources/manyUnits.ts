import { PlotDoubt, PlotPart } from "@/types/plotNumbers";
import { PastedPlotProblem, PlotNumberProblem, UnitType } from "@/utils/enum";
import { MANY_UNITS_MAX } from "@/utils/plotNumbers";

const NOUNS: Record<UnitType, [string, string]> = {
  [UnitType.Plot]: ["plot", "plots"],
  [UnitType.House]: ["house", "houses"],
  [UnitType.Apartment]: ["apartment", "apartments"],
  [UnitType.Other]: ["unit", "units"],
};
const number = (count: number) => count.toLocaleString("en");
export const plotsCount = (count: number, type: UnitType = UnitType.Plot) => `${number(count)} ${NOUNS[type][count === 1 ? 0 : 1]}`;

const MOST_PARTS = 4;
const partText = ({ from, to }: PlotPart) => (to ? `${from} to ${to}` : from);
// "A-1 to A-30, B-2", or the first few "and 9 more".
export const partsText = (parts: PlotPart[]) => {
  const shown = parts.slice(0, MOST_PARTS).map(partText).join(", ");
  return parts.length > MOST_PARTS ? `${shown} and ${parts.length - MOST_PARTS} more` : shown;
};

// Doc 19 §A4: many plots in one save, and one new price for many.
export const manyUnitsContent = {
  open: "Add many",
  title: "Add many plots or houses",
  intro: "Plots with the same size and price go in together.",
  way: "How do you want to add them?",
  typed: "Type the numbers",
  pasted: "Paste from Excel",
  group: (index: number) => `Group ${index}`,
  numbers: "Plot or house numbers",
  numbersHint: "A range, or a list: A-31, A-35, B-2.",
  another: "Add plots at another price",
  removeGroup: "Remove this group",
  // What the screen understood, before anything is saved.
  understood: (count: number, type: UnitType, parts: PlotPart[], rest: string[]) => `${plotsCount(count, type)}: ${[partsText(parts), ...rest].join(", ")}`,
  each: (price: string) => `${price} each`,
  // Correction 8: "1-20" is one plot or twenty.
  readAsMany: ({ text, from, to, count }: PlotDoubt) => `“${text}” is read as ${count} plots, ${from} to ${to}.`,
  sayOne: (text: string) => `It is one plot called ${text}`,
  readAsOne: (text: string) => `“${text}” is read as one plot.`,
  sayMany: ({ from, to, count }: PlotDoubt) => `It is ${count} plots, ${from} to ${to}`,
  undoOne: "It isn't one plot",
  paste: "Rows from your sheet",
  pasteHint: "Copy three columns: number, size, price. Paste them here.",
  pasteReady: (count: number, type: UnitType) => `${plotsCount(count, type)} read.`,
  pasteBad: (count: number) => (count === 1 ? "1 row can't be read." : `${count} rows can't be read.`),
  pastedRows: "The rows as read",
  line: (line: number) => `Line ${line}`,
  save: (count: number, type: UnitType) => (count ? `Save ${plotsCount(count, type)}` : "Save"),
  saved: (count: number) => `${number(count)} added.`,
  // Problems
  noneTyped: "Type at least one number, for example A-1 to A-30.",
  nonePasted: "Paste at least one row: number, size and price.",
  badSize: (numbers: string) => `Please enter the size of ${numbers} as a number, for example 500.`,
  badPrice: (numbers: string) => `Please enter the price of ${numbers} as a number, for example 15000000.`,
  fixRows: (count: number) => (count === 1 ? "Correct or remove the row that can't be read, then save." : `Correct or remove the ${count} rows that can't be read, then save.`),
  twice: (label: string) => `${label} is in the list twice. Each number can be used once in an estate.`,
  tooMany: (count: number) => `That is ${number(count)}. At most ${MANY_UNITS_MAX} can be saved at once: save them in parts.`,
};

export const plotNumberProblem = (kind: PlotNumberProblem, text: string, count = 0): string => {
  const example = { across: "A-1 to A-30, B-1 to B-30", forward: "A-1 to A-30" };
  switch (kind) {
    case PlotNumberProblem.AcrossLetters:
      return `“${text}” goes across two letters or blocks. Type each by itself, for example ${example.across}.`;
    case PlotNumberProblem.Backwards:
      return `“${text}” runs backwards. Put the smaller number first, for example ${example.forward}.`;
    case PlotNumberProblem.NoNumbers:
      return `“${text}” has no numbers to count from and to. Type it like ${example.forward}.`;
    case PlotNumberProblem.Twice:
      return manyUnitsContent.twice(text);
    case PlotNumberProblem.TooMany:
      return manyUnitsContent.tooMany(count);
    case PlotNumberProblem.TooLong:
      return "A plot number can have at most 40 characters. Put a comma between two numbers.";
  }
};

export const PASTED_PROBLEMS: Record<PastedPlotProblem, string> = {
  [PastedPlotProblem.NoNumber]: "No plot number, or a very long one.",
  [PastedPlotProblem.BadSize]: "The size isn't a number.",
  [PastedPlotProblem.BadPrice]: "The price isn't a number.",
  [PastedPlotProblem.Twice]: "This number is in the list twice.",
};

// Correction 7: only the price, and nothing already agreed.
export const changePricesContent = {
  open: "Change prices",
  title: "Change the price of many",
  intro: "Sold and allocated plots keep their price, and nothing already agreed with a buyer changes.",
  which: "Which ones?",
  all: (count: number) => `All that can change (${number(count)})`,
  group: "One price",
  byHand: "Choose them",
  groupField: "Now at",
  groupOption: (count: number, price: string) => `${price}: ${plotsCount(count)}`,
  find: "Find a number",
  list: "Plots to choose",
  chosen: (count: number) => `${number(count)} chosen`,
  price: (currency: string) => `New price of each (${currency})`,
  becomes: (count: number, from: string, to: string) => `${plotsCount(count)}: ${from} becomes ${to}`,
  already: (count: number, price: string) => `${plotsCount(count)} already at ${price}`,
  save: (count: number) => (count ? `Change ${number(count)} ${count === 1 ? "price" : "prices"}` : "Change prices"),
  saved: (count: number) => `${number(count)} ${count === 1 ? "price" : "prices"} changed.`,
  none: "Choose at least one plot.",
  same: "That is already their price.",
  badPrice: "Please enter the new price as a number, for example 16500000.",
};
