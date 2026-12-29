// Mirrors SaleStatus in estapath-backend/src/sale/enum.ts (derived, never stored).
export enum SaleStatus {
  OnTrack = "on_track",
  Overdue = "overdue",
  FullyPaid = "fully_paid",
  Cancelled = "cancelled",
}

// Mirrors InstalmentState in estapath-backend/src/sale/enum.ts.
export enum InstalmentState {
  Paid = "paid",
  PartPaid = "part_paid",
  Overdue = "overdue",
  Upcoming = "upcoming",
}

// Mirrors CancelBuyerStage in estapath-backend/src/sale/enum.ts.
export enum CancelBuyerStage {
  Negotiation = "negotiation",
  Lost = "lost",
}

// How a sale's terms are chosen on the sale form.
export enum TermsSource {
  Plan = "plan",
  Custom = "custom",
}
