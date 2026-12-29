import { plural } from "@/utils/words";

// What a buyer's page says about their WhatsApp chats; the rest is in chatImports.ts.

export const chatCardContent = {
  // The buyer page
  cardTitle: "WhatsApp chat",
  cardHint: "Import a chat you had with this buyer. Nothing is saved until you say who is who.",
  importChat: "Import a WhatsApp chat",
  viewMessages: "View messages",
  cancel: "Cancel",
  someone: "a team member",
  // The buyer page: the kept summary (correction 2.9) and "asked not to be contacted" (2.3)
  summaryCardTitle: "Summary by Estapath AI",
  summaryRead: (from: string, to: string) => `Of the messages from ${from} to ${to}.`,
  summaryPart: (read: number, of: number) => `Read the most recent ${read.toLocaleString("en")} of ${of.toLocaleString("en")} messages.`,
  summaryKept: (name: string, when: string) => `Kept by ${name} on ${when}.`,
  optedOutBanner: (name: string, when: string) => `Asked not to be contacted · marked by ${name} on ${when}`,
  optedOutHint: "Don't contact this buyer. Undo only if they asked to hear from you again.",
  undo: "Undo",
  undoTitle: "Undo “not to be contacted”?",
  undoReason: "Why may the buyer be contacted again?",
  undoReasonHint: "At least 3 characters. It is kept on the buyer's timeline.",
  undoReasonShort: "Say why the buyer may be contacted again.",
  undoConfirm: "Undo",
  doNotContact: "Do not contact",
  // The timeline
  timelineImported: (count: number) => `WhatsApp chat imported: ${plural(count, "message")}`,
  timelineDates: (from: string, to: string) => `${from} – ${to}`,
  timelineRemoved: (reason: string) => `WhatsApp chat import removed: ${reason}`,
  timelineAccepted: "An Estapath AI suggestion from a WhatsApp chat was accepted",
  timelineOptedOut: "Marked as asked not to be contacted",
  timelineOptOutUndone: (reason: string) => `“Not to be contacted” undone: ${reason}`,
};
