export enum DateOrder {
  DayFirst = "day_first",
  MonthFirst = "month_first",
}

// How a sale's terms are given when the file's plan isn't an estate plan (D3).
export enum PlanChoiceMode {
  Existing = "existing",
  Terms = "terms",
}

// 5d: importing a WhatsApp chat (mirrors estapath-backend/src/chatImport/enum.ts).
export enum ChatImportStatus {
  Parsed = "parsed",
  Saving = "saving",
  Reading = "reading",
  ReadyForReview = "ready_for_review",
  Reviewed = "reviewed",
  Failed = "failed",
  Abandoned = "abandoned",
  Discarded = "discarded",
  Removed = "removed",
}

export enum ChatImportSource {
  File = "file",
  Zip = "zip",
  Paste = "paste",
}

export enum ChatSenderRole {
  Buyer = "buyer",
  Staff = "staff",
  Other = "other",
}

export enum ChatMarker {
  Media = "media",
  Deleted = "deleted",
  MissedCall = "missed_call",
  Continued = "continued",
}

export enum DateOrderFrom {
  File = "file",
  Market = "market",
  Person = "person",
}

// How a chat is added on the first screen.
export enum ChatImportWay {
  File = "file",
  Paste = "paste",
}

// 5d: what a chat read suggests (mirrors estapath-backend/src/aiSuggestion/enum.ts).
export enum ChatSuggestionKind {
  ChatSummary = "chat_summary",
  StageChange = "stage_change",
  NextAction = "next_action",
  BuyerFieldUpdate = "buyer_field_update",
  ChatFlag = "chat_flag",
}

// Mirrors ChatFlagType in estapath-backend/src/chatImport/enum.ts.
export enum ChatFlagType {
  StopContact = "stop_contact",
  PaymentClaim = "payment_claim",
  DiscountRequest = "discount_request",
  PriceTalk = "price_talk",
  TeamPromise = "team_promise",
  FraudWorry = "fraud_worry",
  WantsPerson = "wants_person",
}

// Where a flag's quote came from: the AI, or the word check over every message.
export enum ChatFlagSource {
  Ai = "ai",
  WordCheck = "word_check",
}

// Mirrors ChatDetailField in estapath-backend/src/chatImport/enum.ts.
export enum ChatDetailField {
  Country = "country",
  City = "city",
  Language = "language",
  UnitType = "unit_type",
  Estate = "estate",
  InterestNotes = "interest_notes",
  Channel = "channel",
  Budget = "budget",
}

// Why the AI didn't read a chat (mirrors ChatReadProblem).
export enum ChatReadProblem {
  OverLimit = "over_limit",
  Unusable = "unusable",
  Unavailable = "unavailable",
}
