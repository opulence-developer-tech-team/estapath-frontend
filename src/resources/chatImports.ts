import { AiSuggestionStatus, ChatDetailField, ChatFlagType, ChatMarker, ChatSenderRole, ChatSuggestionKind } from "@/utils/enum";

// 5d: importing a WhatsApp chat onto a buyer (13-chat-notes-design.md §10).
const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

export const ROLE_LABELS: Record<ChatSenderRole, string> = {
  [ChatSenderRole.Buyer]: "The buyer",
  [ChatSenderRole.Staff]: "Our team",
  [ChatSenderRole.Other]: "Someone else",
};

// Grey words in place of what WhatsApp left out.
// An accepted suggestion, listed after its import is removed (13 §4.9).
const KIND_WORDS: Record<ChatSuggestionKind, string> = {
  [ChatSuggestionKind.ChatSummary]: "The summary",
  [ChatSuggestionKind.StageChange]: "A stage change",
  [ChatSuggestionKind.NextAction]: "A next action",
  [ChatSuggestionKind.BuyerFieldUpdate]: "A buyer detail",
  [ChatSuggestionKind.ChatFlag]: "A warning",
};
export const acceptedLine = (kind: string, status: string) =>
  `${KIND_WORDS[kind as ChatSuggestionKind] ?? "A suggestion"} (${status === AiSuggestionStatus.Edited ? "changed and accepted" : "accepted"})`;

export const MARKER_LABELS: Record<ChatMarker, string> = {
  [ChatMarker.Media]: "Photo or file (not imported)",
  [ChatMarker.Deleted]: "Message deleted",
  [ChatMarker.MissedCall]: "Missed call",
  [ChatMarker.Continued]: "(continued)",
};

// What each buyer detail is called on a card.
export const DETAIL_LABELS: Record<ChatDetailField, string> = {
  [ChatDetailField.Country]: "Country",
  [ChatDetailField.City]: "City",
  [ChatDetailField.Language]: "Language",
  [ChatDetailField.UnitType]: "Unit types",
  [ChatDetailField.Estate]: "Estates of interest",
  [ChatDetailField.InterestNotes]: "What they want",
  [ChatDetailField.Channel]: "Preferred channel",
  [ChatDetailField.Budget]: "Budget",
};

export const LANGUAGE_LABELS: Record<string, string> = { en: "English", pcm: "Pidgin", yo: "Yoruba", ha: "Hausa", ig: "Igbo" };

// A flag's title, in plain words (13 §6.5).
export const FLAG_TITLES: Record<ChatFlagType, string> = {
  [ChatFlagType.StopContact]: "The buyer asked not to be contacted",
  [ChatFlagType.PaymentClaim]: "The buyer says they paid",
  [ChatFlagType.DiscountRequest]: "The buyer asked for a discount",
  [ChatFlagType.PriceTalk]: "Money talk in the chat",
  [ChatFlagType.TeamPromise]: "Said in the chat by your team",
  [ChatFlagType.FraudWorry]: "The buyer is worried the land or title isn't genuine",
  [ChatFlagType.WantsPerson]: "The buyer asked to speak to someone",
};

export const chatImportsContent = {
  // The buyer page
  cardTitle: "WhatsApp chat",
  cardHint: "Import a chat you had with this buyer. Nothing is saved until you say who is who.",
  importChat: "Import a WhatsApp chat",
  viewMessages: "View messages",

  // 1. Add the chat
  back: "Back to the buyer",
  addTitle: "Import a WhatsApp chat",
  addDescription: (buyer: string) => `Add the chat you had with ${buyer}. You choose who is who before anything is saved.`,
  way: "How do you want to add it?",
  wayFile: "Choose the exported file",
  wayPaste: "Paste the chat",
  fileLabel: "The exported chat (.txt or .zip)",
  fileHint: (megabytes: number) => `Up to ${megabytes} MB. A .zip with photos is fine: only the chat is read.`,
  howIphone: "iPhone: open the chat, tap the name at the top, then Export chat, then Without media.",
  howAndroid: "Android: open the chat, tap ⋮, then More, then Export chat, then Without media.",
  pasteLabel: "The chat's text",
  pasteHint: "Copy the messages from WhatsApp and paste them here, with their dates and names.",
  continue: "Continue",
  chooseFirst: "Choose the file or paste the chat first.",
  tooBig: (megabytes: number) => `This file is over ${megabytes} MB. Export the chat without media.`,
  pasteTooLong: "This is too long to paste. Export the chat as a file instead.",
  reading: "Reading the chat…",
  openEarlier: "Open the buyer's messages",

  // 2. Who is who
  whoTitle: "Who is who?",
  whoDescription: "Choose who each person in the chat is. Exactly one is the buyer.",
  messagesFrom: (count: number) => plural(count, "message"),
  suggested: "Suggested",
  othersNotice: "Messages from people you mark as Someone else won't be saved or read by Estapath AI. Until you save, the whole chat is kept for 14 days so you can finish this step.",
  groupNotice: "This looks like a group chat. Only the buyer's and the team's messages are saved.",
  dateQuestion: "How are the dates written in this chat?",
  dateExample: (example: string) => `For example, the chat has ${example}.`,
  timezone: "Times are read as",
  timezoneHint: "Change it if the phone that exported the chat was set to another time zone.",
  countsLine: (messages: number) => `${plural(messages, "message")} in the chat`,
  unreadableLine: (count: number) => `${plural(count, "line")} couldn't be read`,
  showUnreadable: "Show them",
  hideUnreadable: "Hide them",
  lineNumber: (line: number) => `Line ${line.toLocaleString("en")}`,
  mediaLine: (count: number) => `${plural(count, "photo or file", "photos or files")} in the zip, not imported`,
  overLimit: (count: number) => `${plural(count, "older message")} past the 20,000 limit won't be saved`,
  chooseEveryone: "Choose who each person is.",
  chooseOneBuyer: "Choose exactly one person as the buyer.",
  save: "Save the messages",
  discard: "Discard this import",
  confirmDiscard: "Discard this import? Nothing was saved, and the file is deleted now.",
  discarded: "Import discarded. Nothing was saved.",

  // 3. Saving and reading
  saving: (done: number, total: number) => (total > 0 ? `Saving messages ${done.toLocaleString("en")} of ${total.toLocaleString("en")}` : "Saving the messages…"),
  aiReading: "Estapath AI is reading the chat…",
  canLeave: "You can leave this page. We'll keep going.",
  reconnecting: "Reconnecting…",

  // Saved
  savedTitle: "Messages saved",
  savedLine: (added: number, already: number) =>
    already > 0 ? `${plural(added, "new message")} saved, ${plural(already, "message")} already saved before` : `${plural(added, "message")} saved`,
  othersLeftOut: (count: number) => `${plural(count, "message")} from other people left out`,
  nothingNew: "Nothing new: every message in this chat was already saved.",
  failed: "The messages couldn't be saved. Import the chat again.",
  removedLine: (name: string, reason: string) => `Removed by ${name}: ${reason}`,
  backToBuyer: "Back to the buyer",

  // Imported messages
  messagesTitle: "Imported WhatsApp messages",
  messagesDescription: (buyer: string) => `Messages from chats imported onto ${buyer}, newest first. They are kept apart from the buyer's timeline.`,
  noMessages: "No imported messages yet.",
  older: "Older",
  loading: "Loading…",
  importsTitle: "Imports",
  importLine: (added: number, from: string, to: string) => `${plural(added, "message")}, ${from} – ${to}`,
  importBy: (name: string, when: string) => `Imported by ${name} on ${when}`,
  edited: "(edited)",

  // Remove this import
  remove: "Remove this import",
  removeTitle: "Remove this import?",
  removeWhat: (count: number, buyer: string) => `Its ${plural(count, "message")} will no longer show on ${buyer}'s page, and Estapath AI won't read them again.`,
  removeReason: "Why are you removing it?",
  removeReasonHint: "At least 3 characters. It is shown on the buyer's timeline.",
  removeConfirm: "Remove",
  cancel: "Cancel",
  removed: "Import removed. Its messages no longer show.",
  acceptedTitle: "Accepted from this import (not undone; check each one)",
  reasonShort: "Say why you are removing it.",

  // 4. Review (13 §10)
  reviewTitle: "Check what Estapath AI found",
  reviewDescription: "Nothing changes until you accept it. Each suggestion shows the message it came from.",
  aiLabel: "Estapath AI",
  readAll: (count: number, from: string, to: string) => `Estapath AI read all ${plural(count, "message")}, ${from} – ${to}.`,
  readPart: (read: number, of: number, from: string, to: string) =>
    `Estapath AI read the messages from ${from} to ${to} (${read.toLocaleString("en")} of ${of.toLocaleString("en")}). All ${of.toLocaleString("en")} are saved; older ones weren't read.`,
  readAgain: "Read again",
  leftOut: (count: number) => `${plural(count, "more suggestion")} weren't shown, to keep this short. Nothing was changed because of ${count === 1 ? "it" : "them"}.`,
  summaryLeftOut: "The summary was left out because it had a figure that isn't in the chat.",
  figuresLeftOut: (count: number) =>
    `Left out: ${count === 1 ? "1 suggestion or reason" : `${count.toLocaleString("en")} suggestions or reasons`} with a figure that isn't in the chat, or a price in a next action.`,
  noSuggestions: "Estapath AI has nothing to suggest from this chat.",
  wordCheck: "Found by a word check",
  confidence: (score?: number) => (score === undefined ? "" : score >= 0.85 ? "High confidence" : score >= 0.6 ? "Medium confidence" : "Low confidence"),
  quoteBy: (who: string, when: string) => `${who}, ${when}`,
  buyerWord: "Buyer",
  moreQuotes: (count: number) => `and ${plural(count, "more")}`,
  showAllQuotes: "Show them all",
  current: "Current",
  newValue: "New",
  empty: "Not set",
  accept: "Accept",
  edit: "Edit",
  reject: "Reject",
  saveAndAccept: "Save and accept",
  cancel2: "Cancel",
  gotIt: "Got it",
  summaryTitle: "Summary",
  stageTitle: (stage: string) => `Move to ${stage}`,
  stageFrom: (stage: string) => `Now: ${stage}`,
  lostReason: "Why the buyer was lost",
  lostNote: "Note (optional)",
  stageLabel: "Stage",
  nextTitle: "Next action",
  nextWhen: (when: string) => `When: ${when}`,
  pickDate: "Pick a date",
  nextText: "What to do",
  nextAt: "When",
  detailTitle: (field: string) => `${field}`,
  detailValue: "Value",
  claim: (amount: string) => `The buyer says they paid ${amount}. Check the bank before recording anything.`,
  claimNoFigure: "Check the bank before recording anything.",
  recordPayment: "Record a payment",
  teamPromise: "This is not an approved offer.",
  saidInChat: "Said in the chat. Never shown as a price or an offer.",
  stopWarning: "Respect this before contacting them again.",
  markOptedOut: "Mark as not to be contacted",
  didntMeanIt: "The buyer didn't mean it",
  decided: (status: AiSuggestionStatus, who: string) =>
    status === AiSuggestionStatus.Rejected ? `Rejected by ${who}` : status === AiSuggestionStatus.Expired ? "Expired" : status === AiSuggestionStatus.Edited ? `Changed and accepted by ${who}` : `Accepted by ${who}`,
  you: "you",
  someone: "a team member",
  done: "Done",
  doneTitle: "Review finished",
  doneLine: (saved: number, rejected: number, flags: number) => `${plural(saved, "change")} saved, ${rejected.toLocaleString("en")} rejected, ${plural(flags, "flag")} noted`,
  doneLater: (count: number) => `${plural(count, "suggestion")} not decided yet; they stay here for 14 days.`,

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
  undone: "The buyer may be contacted again.",
  doNotContact: "Do not contact",

  // The timeline
  timelineImported: (count: number) => `WhatsApp chat imported: ${plural(count, "message")}`,
  timelineDates: (from: string, to: string) => `${from} – ${to}`,
  timelineRemoved: (reason: string) => `WhatsApp chat import removed: ${reason}`,
  timelineAccepted: "An Estapath AI suggestion from a WhatsApp chat was accepted",
  timelineOptedOut: "Marked as asked not to be contacted",
  timelineOptOutUndone: (reason: string) => `“Not to be contacted” undone: ${reason}`,
};
