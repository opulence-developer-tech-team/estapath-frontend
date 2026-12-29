// Phase 5c, receipt reading (estapath-backend/src/receipt/enum.ts).
export enum ReceiptInputKind {
  Image = "image",
  Text = "text",
}

export enum MatchConfidence {
  High = "high",
  Medium = "medium",
  Low = "low",
}

export enum ReceiptWarning {
  NotAReceipt = "not_a_receipt",
  CurrencyMismatch = "currency_mismatch",
  AmountNotInText = "amount_not_in_text",
  AmountUnclear = "amount_unclear",
  DateInFuture = "date_in_future",
  DateOld = "date_old",
  DateUnclear = "date_unclear",
  DetailsRemoved = "details_removed",
}

export enum ReceiptDuplicateReason {
  SameReceipt = "same_receipt",
  SameAmountDateReference = "same_amount_date_reference",
}

export enum MatchReasonKind {
  NextInstalment = "next_instalment",
  OverdueInstalments = "overdue_instalments",
  FullBalance = "full_balance",
  SameName = "same_name",
  CloseName = "close_name",
  NarrationName = "narration_name",
  NarrationUnit = "narration_unit",
  ChosenBuyer = "chosen_buyer",
}
