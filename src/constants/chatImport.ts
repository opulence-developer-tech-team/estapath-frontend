import { ROUTES } from "@/constants/auth";

// Relative to /api/v1 (5d: importing a WhatsApp chat, 13-chat-notes-design.md).
export const CHAT_IMPORT_API = {
  IMPORTS: "/chat-imports",
  PASTE: "/chat-imports/paste",
} as const;

export const chatImportApi = (id: string) => `${CHAT_IMPORT_API.IMPORTS}/${id}`;
export const chatImportActionApi = (id: string, action: "confirm" | "discard" | "remove" | "done" | "read-again") => `${chatImportApi(id)}/${action}`;
export const chatSuggestionApi = (id: string, suggestionId: string, decision: "accept" | "reject") => `${chatImportApi(id)}/suggestions/${suggestionId}/${decision}`;
export const optOutUndoApi = (buyerId: string) => `/buyers/${buyerId}/opt-out/undo`;
export const buyerChatImportsApi = (buyerId: string) => `/buyers/${buyerId}/chat-imports`;
export const buyerImportedMessagesApi = (buyerId: string) => `/buyers/${buyerId}/imported-messages`;

// Pages under one buyer.
export const newChatImportPage = (buyerId: string) => `${ROUTES.BUYERS}/${buyerId}/chat-import`;
export const chatImportPage = (buyerId: string, importId: string) => `${ROUTES.BUYERS}/${buyerId}/chat-import/${importId}`;
export const importedMessagesPage = (buyerId: string) => `${ROUTES.BUYERS}/${buyerId}/messages`;

// Match the API's limits (13 §3.4); checked there too, by the bytes.
export const CHAT_ACCEPT = ".txt,.zip,text/plain,application/zip";
export const CHAT_MAX_BYTES = 20 * 1024 * 1024;
export const CHAT_PASTE_MAX = 150_000;
export const CHAT_REMOVE_REASON_MAX = 300;
export const OPT_OUT_UNDO_REASON_MAX = 300;
export const CHAT_SUMMARY_MAX = 600;
// A flag card shows this many quotes, then "and N more" (correction 2.5).
export const CHAT_QUOTES_SHOWN = 10;
// While the messages are saved the page asks for progress this often.
export const CHAT_POLL_MS = 1500;
export const CHAT_POLL_MAX_MS = 15_000;
export const chatPollDelay = (failures: number) => Math.min(CHAT_POLL_MS * 2 ** Math.max(failures - 1, 0), CHAT_POLL_MAX_MS);
// The time zones offered beside the company's own (a buyer abroad).
export const CHAT_TIMEZONES = ["Africa/Lagos", "Africa/Accra", "Africa/Nairobi", "Africa/Johannesburg", "Europe/London", "Europe/Berlin", "America/New_York", "America/Chicago", "America/Toronto", "America/Los_Angeles", "Asia/Dubai"] as const;
