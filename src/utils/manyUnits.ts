import { ManyUnitsDraft, PlotGroupDraft } from "@/types/plotNumbers";
import { OrganizationMarket } from "@/types/estate";
import { manyUnitsContent, partsText, plotNumberProblem } from "@/resources/manyUnits";
import { ManyUnitsWay, UnitType } from "@/utils/enum";
import { toMinorUnits } from "@/utils/money";
import { firstTwice, MANY_UNITS_MAX, readPastedPlots, readPlotNumbers } from "@/utils/plotNumbers";

export const MAX_GROUPS = 10;

export const emptyGroup = (market: OrganizationMarket, like?: PlotGroupDraft): PlotGroupDraft => ({
  numbers: "",
  ones: [],
  type: like?.type ?? UnitType.Plot,
  size: like?.size ?? "",
  sizeUnit: like?.sizeUnit ?? market.sizeUnits[0],
  price: "",
});

export const emptyManyUnits = (market: OrganizationMarket): ManyUnitsDraft => ({
  way: ManyUnitsWay.Typed,
  groups: [emptyGroup(market)],
  pasted: "",
  pastedType: UnitType.Plot,
  pastedSizeUnit: market.sizeUnits[0],
});

export const readPositive = (text: string) => {
  const value = Number(text.replace(/[\s,]/g, ""));
  return text.trim() && value > 0 ? value : null;
};

interface UnitToSave {
  label: string;
  type: UnitType;
  size: { value: number; unit: string };
  priceMinor: number;
}

// The form as the API wants it, or the first thing that is wrong, in words.
export const manyUnitsToSave = (draft: ManyUnitsDraft, market: OrganizationMarket): { units: UnitToSave[] } | { problem: string } => {
  const units: UnitToSave[] = [];
  if (draft.way === ManyUnitsWay.Pasted) {
    const rows = readPastedPlots(draft.pasted, market.currency);
    if (!rows.length) return { problem: manyUnitsContent.nonePasted };
    const bad = rows.filter((row) => row.problem).length;
    if (bad) return { problem: manyUnitsContent.fixRows(bad) };
    for (const row of rows) units.push({ label: row.label, type: draft.pastedType, size: { value: row.sizeValue!, unit: draft.pastedSizeUnit }, priceMinor: row.priceMinor! });
  } else {
    for (const group of draft.groups) {
      const read = readPlotNumbers(group.numbers, group.ones);
      if (read.problem) return { problem: plotNumberProblem(read.problem.kind, read.problem.text, read.problem.count) };
      if (!read.labels.length) return { problem: manyUnitsContent.noneTyped };
      const size = readPositive(group.size);
      if (size === null) return { problem: manyUnitsContent.badSize(partsText(read.parts)) };
      const priceMinor = toMinorUnits(group.price, market.currency);
      if (!priceMinor) return { problem: manyUnitsContent.badPrice(partsText(read.parts)) };
      for (const label of read.labels) units.push({ label, type: group.type, size: { value: size, unit: group.sizeUnit }, priceMinor });
    }
  }
  const twice = firstTwice(units.map((unit) => unit.label));
  if (twice) return { problem: manyUnitsContent.twice(twice) };
  if (units.length > MANY_UNITS_MAX) return { problem: manyUnitsContent.tooMany(units.length) };
  return { units };
};

// How many would be saved, for the button; 0 while something is missing.
export const manyUnitsCount = (draft: ManyUnitsDraft, currency: string) =>
  draft.way === ManyUnitsWay.Pasted
    ? readPastedPlots(draft.pasted, currency).filter((row) => !row.problem).length
    : draft.groups.reduce((sum, group) => {
        const read = readPlotNumbers(group.numbers, group.ones);
        return sum + (read.problem ? 0 : read.labels.length);
      }, 0);
