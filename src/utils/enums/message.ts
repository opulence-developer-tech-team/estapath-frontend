// What a message, or a call made from the daily list, is about (the API's
// MessagePurpose).
export enum MessagePurpose {
  FirstContact = "first_contact",
  FollowUp = "follow_up",
  InspectionConfirm = "inspection_confirm",
  InspectionReminder = "inspection_reminder",
  AfterInspection = "after_inspection",
  AfterNoShow = "after_no_show",
  InstalmentDueSoon = "instalment_due_soon",
  InstalmentDueToday = "instalment_due_today",
  InstalmentOverdue = "instalment_overdue",
}

// Mirrors PaperPurpose in estapath-backend/src/timeline/enum.ts: messages
// that carry a paper of ours. No AI words them, and no follow-up is asked.
export enum PaperPurpose {
  PaymentReceipt = "payment_receipt",
  ReceiptNotValid = "receipt_not_valid",
  BuyerStatement = "buyer_statement",
}

// Mirrors DayPurpose in estapath-backend/src/timeline/enum.ts: messages about
// a group day. The same rules.
export enum DayPurpose {
  Invitation = "day_invitation",
  Changed = "day_changed",
  Cancelled = "day_cancelled",
}

// How a message goes out from the person's own phone (15 §7).
export enum MessageChannel {
  WhatsApp = "whatsapp",
  Sms = "sms",
  Messenger = "messenger",
  Instagram = "instagram",
  Copied = "copied",
  Shared = "shared",
}

export enum MessageLanguage {
  English = "en",
  Pidgin = "pcm",
}

export enum MessageAnswer {
  Sent = "sent",
  NotSent = "not_sent",
}

// Where Estapath AI's wording of a message stands on the page (15 §10).
export enum DraftState {
  Asking = "asking",
  // It took the plain message's place.
  Used = "used",
  // It came too late, or after the person began: a button shows it.
  Offered = "offered",
  None = "none",
}

export enum DraftSource {
  Template = "template",
  Ai = "ai",
}
