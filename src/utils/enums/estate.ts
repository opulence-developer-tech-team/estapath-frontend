// Mirrors EstateStatus in estapath-backend/src/estate/enum.ts.
export enum EstateStatus {
  Active = "active",
  Archived = "archived",
}

// Mirrors UnitType in estapath-backend/src/unit/enum.ts.
export enum UnitType {
  Plot = "plot",
  House = "house",
  Apartment = "apartment",
  Other = "other",
}

// Mirrors HouseType in estapath-backend/src/unit/enum.ts (11 December).
export enum HouseType {
  Terrace = "terrace",
  SemiDetached = "semi_detached",
  Detached = "detached",
  Duplex = "duplex",
  Bungalow = "bungalow",
  Other = "other",
}

// Mirrors FinishingLevel in estapath-backend/src/unit/enum.ts.
export enum FinishingLevel {
  Carcass = "carcass",
  SemiFinished = "semi_finished",
  FullyFinished = "fully_finished",
}

// Mirrors UnitStatus in estapath-backend/src/unit/enum.ts.
export enum UnitStatus {
  Available = "available",
  Reserved = "reserved",
  Sold = "sold",
  Allocated = "allocated",
}

// Mirrors the enums in estapath-backend/src/paymentPlan/enum.ts.
export enum DepositType {
  Fixed = "fixed",
  Percent = "percent",
}

export enum InstalmentAmountRule {
  FixedAmount = "fixed_amount",
  EqualSplit = "equal_split",
}

export enum PlanFrequency {
  Monthly = "monthly",
}

// Doc 19 §A4: why plot numbers as typed can't be read.
export enum PlotNumberProblem {
  // "A-1 to B-30"
  AcrossLetters = "across_letters",
  // "A-30 to A-1"
  Backwards = "backwards",
  // "A to Z": nothing to count
  NoNumbers = "no_numbers",
  Twice = "twice",
  TooMany = "too_many",
  TooLong = "too_long",
}

// Why one row copied from Excel can't be read.
export enum PastedPlotProblem {
  NoNumber = "no_number",
  BadSize = "bad_size",
  BadPrice = "bad_price",
  Twice = "twice",
}

// How the numbers of many plots are given.
export enum ManyUnitsWay {
  Typed = "typed",
  Pasted = "pasted",
}

// The two ready payment plans (doc 19 §A2, step 4).
export enum PlanShape {
  Instalments = "instalments",
  Outright = "outright",
}

// Which plots get the new price (doc 19 §A4, correction 7).
export enum PriceTarget {
  All = "all",
  Group = "group",
  ByHand = "by_hand",
}

// The form open at the top of an estate's Units tab.
export enum UnitPanelForm {
  One = "one",
  Many = "many",
  Prices = "prices",
}
