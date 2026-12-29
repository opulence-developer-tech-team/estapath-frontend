// Mirrors BuyerStage in estapath-backend/src/buyer/enum.ts (spec §3).
export enum BuyerStage {
  Enquiry = "enquiry",
  Contacted = "contacted",
  Qualified = "qualified",
  InspectionScheduled = "inspection_scheduled",
  InspectionCompleted = "inspection_completed",
  Negotiation = "negotiation",
  Purchased = "purchased",
  PayingInstalments = "paying_instalments",
  FullyPaid = "fully_paid",
  Lost = "lost",
}

// Mirrors BuyerSource in estapath-backend/src/buyer/enum.ts.
export enum BuyerSource {
  WhatsApp = "whatsapp",
  Facebook = "facebook",
  Instagram = "instagram",
  TikTok = "tiktok",
  X = "x",
  Snapchat = "snapchat",
  PhoneCall = "phone_call",
  Sms = "sms",
  Referral = "referral",
  Realtor = "realtor",
  WalkIn = "walk_in",
  Import = "import",
  Other = "other",
}

// Mirrors BuyerLocationType in estapath-backend/src/buyer/enum.ts.
export enum BuyerLocationType {
  InCountry = "in_country",
  Abroad = "abroad",
}

// Mirrors LostReason in estapath-backend/src/buyer/enum.ts.
export enum LostReason {
  Price = "price",
  Location = "location",
  WentElsewhere = "went_elsewhere",
  NoResponse = "no_response",
  NotReady = "not_ready",
  FraudFear = "fraud_fear",
  Other = "other",
}

// Mirrors PreferredChannel in estapath-backend/src/buyer/enum.ts.
export enum PreferredChannel {
  WhatsApp = "whatsapp",
  Sms = "sms",
  Call = "call",
  Messenger = "messenger",
  Instagram = "instagram",
}

// Mirrors BuyerSwitch in estapath-backend/src/buyer/enum.ts.
export enum BuyerSwitch {
  SalesAutomation = "salesAutomation",
  PaymentReminders = "paymentReminders",
}

// Mirrors TimelineKind in estapath-backend/src/timeline/enum.ts.
export enum TimelineKind {
  SystemEvent = "system_event",
  InternalNote = "internal_note",
  Call = "call",
  ConversationMessage = "conversation_message",
}

// Mirrors SystemEventType in estapath-backend/src/timeline/enum.ts.
export enum SystemEventType {
  BuyerCreated = "buyer_created",
  StageChanged = "stage_changed",
  Assigned = "assigned",
  SwitchChanged = "switch_changed",
  NoteHidden = "note_hidden",
  InspectionScheduled = "inspection_scheduled",
  InspectionStatusChanged = "inspection_status_changed",
  CampaignDetected = "campaign_detected",
  SaleCreated = "sale_created",
  SalePlanChanged = "sale_plan_changed",
  SaleReallocated = "sale_reallocated",
  SaleCancelled = "sale_cancelled",
  UnappliedApplied = "unapplied_applied",
  // 5d (13-chat-notes-design.md)
  ChatImported = "chat_imported",
  ChatImportRemoved = "chat_import_removed",
  SuggestionAccepted = "suggestion_accepted",
  OptedOut = "opted_out",
  OptOutUndone = "opt_out_undone",
  MessageMarkedNotSent = "message_marked_not_sent",
  ToldReceiptInvalid = "told_receipt_invalid",
  ToldDayChanged = "told_day_changed",
  InspectionOutcomeAdded = "inspection_outcome_added",
}

// Mirrors CallDirection in estapath-backend/src/timeline/enum.ts.
export enum CallDirection {
  Inbound = "inbound",
  Outbound = "outbound",
}

// Mirrors CallOutcome in estapath-backend/src/timeline/enum.ts.
export enum CallOutcome {
  Answered = "answered",
  NoAnswer = "no_answer",
  Busy = "busy",
  Voicemail = "voicemail",
  Failed = "failed",
}

// Mirrors CapturedVia in estapath-backend/src/buyerAttribution/enum.ts (the
// ways a person links a campaign).
export enum CapturedVia {
  Manual = "manual",
  RefCodeInMessage = "ref_code_in_message",
}

// Mirrors RemovalBlock in estapath-backend/src/buyerRemoval/enum.ts.
export enum RemovalBlock {
  OwesOnSale = "owes_on_sale",
  MoneyHeld = "money_held",
  RefundDue = "refund_due",
  PaymentWaiting = "payment_waiting",
  VisitAhead = "visit_ahead",
  ImportOpen = "import_open",
  ChatOpen = "chat_open",
  LawNotAnswered = "law_not_answered",
}

// What is being added to a buyer's timeline.
export enum ComposerKind {
  Note = "note",
  Call = "call",
}
