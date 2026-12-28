// Buyers imported from a file: apart from enum.ts, which every page's first
// visit loads.

// Phase 5b: importing records. Mirrors estapath-backend/src/importBatch/enum.ts.
export enum ImportBatchStatus {
  Uploaded = "uploaded",
  Mapping = "mapping",
  Review = "review",
  DryRun = "dry_run",
  Confirmed = "confirmed",
  Importing = "importing",
  Done = "done",
  Failed = "failed",
  Undoing = "undoing",
  Undone = "undone",
  Abandoned = "abandoned",
}

export enum ImportSourceKind {
  Sheet = "sheet",
  Photo = "photo",
}

export enum ImportField {
  BuyerName = "buyer_name",
  Phone = "phone",
  Email = "email",
  Unit = "unit",
  Price = "price",
  Plan = "plan",
  SaleDate = "sale_date",
  PaymentDate = "payment_date",
  Amount = "payment_amount",
  Reference = "reference",
  Notes = "notes",
  Ignore = "ignore",
}

export enum ImportJobKind {
  Read = "read",
  Convert = "convert",
  DryRun = "dry_run",
  Import = "import",
  Undo = "undo",
}

export enum ImportConfidence {
  High = "high",
  Check = "check",
  Low = "low",
}

export enum ImportRowDecision {
  Import = "import",
  Skip = "skip",
}

export enum ImportValueSource {
  Code = "code",
  Reader = "reader",
  Photo = "photo",
  Person = "person",
}

export enum ImportIssue {
  UnreadableAmount = "unreadable_amount",
  UnreadableDate = "unreadable_date",
  AmbiguousDate = "ambiguous_date",
  FutureDate = "future_date",
  InvalidPhone = "invalid_phone",
  MissingBuyer = "missing_buyer",
  MissingUnit = "missing_unit",
  MissingPrice = "missing_price",
  MissingSaleDate = "missing_sale_date",
  DuplicatePayment = "duplicate_payment",
  PhoneMatchesExistingBuyer = "phone_matches_existing_buyer",
  NameDiffersForPhone = "name_differs_for_phone",
  UnitAlreadySold = "unit_already_sold",
  PlanUnknown = "plan_unknown",
  PaidMoreThanPrice = "paid_more_than_price",
  ConflictingSaleDetails = "conflicting_sale_details",
  NeedsPerson = "needs_person",
  LowConfidence = "low_confidence",
  NotARecord = "not_a_record",
}

export enum ImportSkipReason {
  Blank = "blank",
  Totals = "totals",
  Header = "header",
  NotARecord = "not_a_record",
  Duplicate = "duplicate",
  Person = "person",
}

export enum UndoBlock {
  TooOld = "too_old",
  OtherMoneyOnSale = "other_money_on_sale",
  PaymentChanged = "payment_changed",
  PlanChanged = "plan_changed",
  SaleCancelled = "sale_cancelled",
  DifferentPersonNeeded = "different_person_needed",
  NotFinished = "not_finished",
}

export enum MappingSource {
  Ai = "ai",
  Guess = "guess",
  Person = "person",
}

export enum BulkRowAction {
  AcceptHigh = "accept_high",
  SkipIssue = "skip_issue",
  VerifyAll = "verify_all",
  UnverifyAll = "unverify_all",
}

// The step indicator: upload → map → review → check totals → confirm.
export enum ImportStep {
  Upload = "upload",
  Map = "map",
  Review = "review",
  Totals = "totals",
  Confirm = "confirm",
}
