// Receipts and statements for buyers, and group inspection days (17): apart
// from enum.ts, which every page's first visit loads.

// Mirrors ReceiptStanding in estapath-backend/src/issuedReceipt/enum.ts.
export enum ReceiptStanding {
  Valid = "valid",
  Replaced = "replaced",
  NotValid = "not_valid",
}

// Mirrors ReceiptReason: the two a person may ask for.
export enum ReceiptReason {
  NamesPlot = "names_plot",
  NameCorrected = "name_corrected",
}

// Mirrors InstalmentStanding in estapath-backend/src/buyerStatement/enum.ts.
export enum InstalmentStanding {
  Paid = "paid",
  PartPaid = "part_paid",
  Overdue = "overdue",
  DueThatDay = "due_that_day",
  NotDueYet = "not_due_yet",
}

// Mirrors InspectionDayStatus in estapath-backend/src/inspectionDay/enum.ts.
export enum InspectionDayStatus {
  Open = "open",
  Closed = "closed",
  Cancelled = "cancelled",
}

// Mirrors AddResult in estapath-backend/src/inspectionDay/enum.ts: what
// happened to each buyer someone asked to add to a group day.
export enum AddResult {
  Added = "added",
  Moved = "moved",
  AlreadyOn = "already_on",
  HasVisit = "has_visit",
  NotYours = "not_yours",
  NoSeat = "no_seat",
}

// Mirrors EarlierVisit in estapath-backend/src/inspectionDay/enum.ts.
export enum EarlierVisit {
  Move = "move",
  KeepBoth = "keep_both",
}

// What a person at the gate taps. Mirrors DayMark in
// estapath-backend/src/inspectionDay/enum.ts.
export enum DayMark {
  Came = "came",
  DidNotCome = "did_not_come",
}

// Whose number somebody at the gate gave. Mirrors GateFound, same file.
export enum GateFound {
  Known = "known",
  Taken = "taken",
  New = "new",
  OnTheList = "on_the_list",
}
