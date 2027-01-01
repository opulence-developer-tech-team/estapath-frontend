import { ManyUnitsWay, PastedPlotProblem, PlotNumberProblem, UnitType } from "@/utils/enum";

// What a person wrote in the plot numbers field, read (doc 19 §A4).
export interface PlotNumbers {
  labels: string[];
  // The pieces as understood, for the sentence shown before saving.
  parts: PlotPart[];
  problem: { kind: PlotNumberProblem; text: string; count?: number } | null;
  // "1-20" can be one plot or twenty. Every piece that can be read both
  // ways, and how it was read.
  doubts: PlotDoubt[];
}

export interface PlotPart {
  from: string;
  to?: string;
  count: number;
}

export interface PlotDoubt {
  // As typed: the one plot's name if it is one.
  text: string;
  from: string;
  to: string;
  count: number;
  asOne: boolean;
}

// One row copied from Excel.
export interface PastedPlot {
  line: number;
  label: string;
  sizeValue: number | null;
  priceMinor: number | null;
  problem: PastedPlotProblem | null;
  text: string;
}

// Plots that go in together: the same type, size and price.
export interface PlotGroupDraft {
  numbers: string;
  // The doubtful pieces ("1-20") the person said are one plot.
  ones: string[];
  type: UnitType;
  size: string;
  sizeUnit: string;
  price: string;
}

// Everything typed in the "many plots" form, as text, so it can be kept.
export interface ManyUnitsDraft {
  way: ManyUnitsWay;
  groups: PlotGroupDraft[];
  pasted: string;
  pastedType: UnitType;
  pastedSizeUnit: string;
}
