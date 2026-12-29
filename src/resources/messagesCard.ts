import { DayPurpose, MessageChannel, MessagePurpose, PaperPurpose } from "@/utils/enum";

// What a buyer's page says about messages before one is opened; the rest is in messages.ts.

export const PURPOSE_LABELS: Record<MessagePurpose | PaperPurpose | DayPurpose, string> = {
  [MessagePurpose.FirstContact]: "First message",
  [MessagePurpose.FollowUp]: "Follow-up",
  [MessagePurpose.InspectionConfirm]: "Inspection today",
  [MessagePurpose.InspectionReminder]: "Inspection tomorrow",
  [MessagePurpose.AfterInspection]: "After the inspection",
  [MessagePurpose.AfterNoShow]: "After a no-show",
  [MessagePurpose.InstalmentDueSoon]: "Instalment due soon",
  [MessagePurpose.InstalmentDueToday]: "Instalment due today",
  [MessagePurpose.InstalmentOverdue]: "Instalment overdue",
  [PaperPurpose.PaymentReceipt]: "Receipt",
  [PaperPurpose.ReceiptNotValid]: "Receipt no longer valid",
  [PaperPurpose.BuyerStatement]: "Statement as at",
  [DayPurpose.Invitation]: "Invitation to a group day",
  [DayPurpose.Changed]: "Group day changed",
  [DayPurpose.Cancelled]: "Group day cancelled",
};

export const CHANNEL_NAMES: Record<MessageChannel, string> = {
  [MessageChannel.WhatsApp]: "WhatsApp",
  [MessageChannel.Sms]: "SMS",
  [MessageChannel.Messenger]: "Messenger",
  [MessageChannel.Instagram]: "Instagram",
  [MessageChannel.Copied]: "Copied words",
  [MessageChannel.Shared]: "Shared as a file",
};

export const messageCardContent = {
  cardTitle: "Send a message",
  writeOne: "Write a message",
  // Did you send it?
  question: (name: string) => `Did you send it to ${name}?`,
  // On the timeline.
  badge: "Message",
  about: (channel: string, purpose: string, byAi: boolean, edited: boolean) => `${channel} · ${purpose} · ${byAi ? "Estapath AI's wording" : "plain message"}${edited ? ", changed" : ""}`,
  notSentMark: (by: string | undefined, when: string) => `Not sent (corrected${by ? ` by ${by}` : ""}, ${when})`,
  undo: "I didn't send this",
  confirmUndo: "Mark this message as not sent? It stays on the timeline with that mark.",
  corrected: "A message was marked as not sent",
  // A receipt with its number, or a statement with its day.
  aboutReceipt: (channel: string, purpose: string, number: string) => `${channel} · ${purpose} ${number}`,
  buyerAsked: "The buyer had asked not to be contacted, and asked for this.",
  toldDay: "Told them that the group day changed or is cancelled",
  toldInvalid: (number: string) => `Told them that receipt ${number} is no longer valid`,
};

export const messageOpening = {
  opening: "Reading this buyer…",
};
