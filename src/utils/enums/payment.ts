// Mirrors PaymentStatus in estapath-backend/src/payment/enum.ts: the badge.
export enum PaymentStatus {
  PendingVerification = "pending_verification",
  Confirmed = "confirmed",
  Rejected = "rejected",
  PartReversed = "part_reversed",
  Reversed = "reversed",
  PartRefunded = "part_refunded",
  Refunded = "refunded",
}

// Mirrors VerificationStatus in estapath-backend/src/paymentState/enum.ts.
export enum VerificationStatus {
  PendingVerification = "pending_verification",
  Confirmed = "confirmed",
  Rejected = "rejected",
}

// Mirrors PaymentList in estapath-backend/src/payment/enum.ts.
export enum PaymentList {
  Verification = "verification",
  Unmatched = "unmatched",
}

// Mirrors PaymentEventType in estapath-backend/src/paymentEvent/enum.ts.
export enum PaymentEventType {
  Matched = "matched",
  VerificationConfirmed = "verification_confirmed",
  VerificationRejected = "verification_rejected",
  Reversed = "reversed",
  Refunded = "refunded",
}

// Mirrors HistoryView in estapath-backend/src/ledger/enum.ts.
export enum HistoryView {
  AsRecorded = "as_recorded",
  AsCorrected = "as_corrected",
}

// The decisions on a payment's page (one form open at a time).
export enum PaymentAction {
  Reject = "reject",
  Correct = "correct",
  Match = "match",
}
