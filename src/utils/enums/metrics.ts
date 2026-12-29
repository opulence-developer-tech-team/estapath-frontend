// Performance (16 §2): every figure. Mirrors estapath-backend/src/metrics/enum.ts.
export enum MetricKey {
  Enquiries = "enquiries",
  Qualified = "qualified",
  InspectionsBooked = "inspections_booked",
  InspectionsCompleted = "inspections_completed",
  NoShows = "no_shows",
  Purchases = "purchases",
  SalesValue = "sales_value",
  SalesCancelled = "sales_cancelled",
  Per100 = "per_100",
  FirstContact = "first_contact",
  NotYetContacted = "not_yet_contacted",
  NotTimed = "not_timed",
  OverdueFollowUps = "overdue_follow_ups",
  Collected = "collected",
  Refunded = "refunded",
  KeptAfterRefunds = "kept_after_refunds",
  Outstanding = "outstanding",
  Overdue = "overdue",
  OverdueBuyers = "overdue_buyers",
  Reminded = "reminded",
  PaidAfterReminder = "paid_after_reminder",
  WaitingToBeVerified = "waiting_to_be_verified",
}

// Its sections, each with its own address and request (16 §11.1).
export enum PerformanceSection {
  Sales = "sales",
  Collections = "collections",
  // The Owner's alone.
  Reps = "reps",
  Sources = "sources",
  Ai = "ai",
}

export enum PeriodChoice {
  ThisMonth = "this_month",
  LastMonth = "last_month",
  Last3Months = "last_3_months",
  ThisYear = "this_year",
  Custom = "custom",
}

// The figures an Owner/Admin may type for a month before Estapath (16 §9).
export enum BaselineField {
  Enquiries = "enquiries",
  Qualified = "qualified",
  InspectionsBooked = "inspectionsBooked",
  InspectionsCompleted = "inspectionsCompleted",
  Purchases = "purchases",
  AvgFirstContactMinutes = "avgFirstContactMinutes",
  OverdueFollowUps = "overdueFollowUps",
  Collections = "collectionsMinor",
  Outstanding = "outstandingMinor",
  Overdue = "overdueMinor",
  PaidAfterReminder = "paidAfterReminder",
}

export enum ComparisonBasis {
  Measured = "measured",
  // Typed by the company, for a month before Estapath.
  Baseline = "baseline",
  None = "none",
}

export enum RateStep {
  Qualified = "qualified",
  InspectionsBooked = "inspections_booked",
  InspectionsCompleted = "inspections_completed",
  Purchases = "purchases",
}

// How a figure is written.
export enum FigureUnit {
  Count = "count",
  Money = "money",
  Minutes = "minutes",
}

// What it means when a figure goes up (16 §9.2).
export enum UpIs {
  Good = "good",
  Bad = "bad",
  Neither = "neither",
}

export enum ChangeTone {
  Good = "good",
  Bad = "bad",
  Neutral = "neutral",
}
