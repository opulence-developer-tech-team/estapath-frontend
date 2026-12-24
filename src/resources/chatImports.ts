import { ChatMarker, ChatSenderRole } from "@/utils/enum";

// 5d: importing a WhatsApp chat onto a buyer (13-chat-notes-design.md §10).
const plural = (count: number, one: string, many = `${one}s`) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

export const ROLE_LABELS: Record<ChatSenderRole, string> = {
  [ChatSenderRole.Buyer]: "The buyer",
  [ChatSenderRole.Staff]: "Our team",
  [ChatSenderRole.Other]: "Someone else",
};

// Grey words in place of what WhatsApp left out.
export const MARKER_LABELS: Record<ChatMarker, string> = {
  [ChatMarker.Media]: "Photo or file (not imported)",
  [ChatMarker.Deleted]: "Message deleted",
  [ChatMarker.MissedCall]: "Missed call",
  [ChatMarker.Continued]: "(continued)",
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

  // The timeline
  timelineImported: (count: number) => `WhatsApp chat imported: ${plural(count, "message")}`,
  timelineDates: (from: string, to: string) => `${from} – ${to}`,
  timelineRemoved: (reason: string) => `WhatsApp chat import removed: ${reason}`,
};
