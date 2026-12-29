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
