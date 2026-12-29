// Accept or reject an AI suggestion (the endpoint's last path part).
export enum SuggestionDecision {
  Accept = "accept",
  Reject = "reject",
}

// Mirrors estapath-backend/src/ai/enum.ts and src/llm/enum.ts (Phase 5a).
export enum EstateAiState {
  Off = "off",
  Active = "active",
  Inactive = "inactive",
}

export enum AiReadinessItem {
  PricesAndPlans = "prices_and_plans",
  LocationAndDirections = "location_and_directions",
  TitleDocuments = "title_documents",
  IncludedAndFees = "included_and_fees",
  InspectionTimes = "inspection_times",
  BuyerQuestions = "buyer_questions",
}

export enum AiLimitLevel {
  Ok = "ok",
  Warning = "warning",
  Reached = "reached",
}

export enum AiImpactChange {
  ApproveVersion = "approve_version",
  DeactivatePlan = "deactivate_plan",
  DeletePlan = "delete_plan",
  ArchiveEstate = "archive_estate",
}

export enum AiTask {
  SuggestBuyerQuestions = "suggest_buyer_questions",
  ImportMapColumns = "import_map_columns",
  ImportReadRows = "import_read_rows",
  ImportReadPhoto = "import_read_photo",
  ReceiptReadImage = "receipt_read_image",
  ReceiptReadText = "receipt_read_text",
  ChatRead = "chat_read",
  InspectionOutcome = "inspection_outcome",
  DraftMessage = "draft_message",
}

export enum AiModel {
  Haiku55 = "claude-haiku-5-5",
  Sonnet55 = "claude-sonnet-5-5",
  Opus55 = "claude-opus-5-5",
}

export enum AiRunOutcome {
  Ok = "ok",
  ValidationFailed = "validation_failed",
  Refused = "refused",
  Error = "error",
  Blocked = "blocked",
}

export enum AiSuggestionStatus {
  Pending = "pending",
  Accepted = "accepted",
  Edited = "edited",
  Rejected = "rejected",
  Expired = "expired",
}

// Mirrors estapath-backend/src/aiSuggestion/enum.ts.
export enum AiSuggestionKind {
  BuyerQuestion = "buyer_question",
  ReceiptMatch = "receipt_match",
  ChatSummary = "chat_summary",
  StageChange = "stage_change",
  NextAction = "next_action",
  BuyerFieldUpdate = "buyer_field_update",
  ChatFlag = "chat_flag",
  InspectionOutcome = "inspection_outcome",
  DraftMessage = "draft_message",
}
