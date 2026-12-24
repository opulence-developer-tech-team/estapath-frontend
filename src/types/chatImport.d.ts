import { ChatImportSource, ChatImportStatus, ChatMarker, ChatSenderRole, DateOrder, DateOrderFrom } from "@/utils/enum";

// 5d: a WhatsApp chat imported onto a buyer (GET /chat-imports/:id).
export interface ChatSender {
  index: number;
  label: string;
  messageCount: number;
  role?: ChatSenderRole;
  suggestedRole?: ChatSenderRole;
  why?: string;
}

export interface ChatImportCounts {
  lines: number;
  messages: number;
  continuations: number;
  media: number;
  deleted: number;
  missedCalls: number;
  system: number;
  unreadable: number;
  others: number;
  added: number;
  alreadySaved: number;
  overLimit: number;
  mediaLeftOut: number;
  otherTextLeftOut: number;
}

export interface AcceptedFromImport {
  id: string;
  kind: string;
  status: string;
  decidedAt?: string;
}

export interface PublicChatImport {
  id: string;
  buyerId: string;
  status: ChatImportStatus;
  source: ChatImportSource;
  originalName?: string;
  group: boolean;
  senders: ChatSender[];
  counts: ChatImportCounts;
  unreadableLines: { line: number; text?: string }[];
  dateOrder: DateOrder;
  dateOrderFrom: DateOrderFrom;
  dateExample?: string;
  timezone: string;
  firstMessageAt?: string;
  lastMessageAt?: string;
  progress?: { done: number; total: number };
  working: boolean;
  read?: { fromAt?: string; toAt?: string; messages: number; of: number };
  notice?: string;
  createdAt: string;
  createdBy: { id: string; name?: string };
  confirmedAt?: string;
  reviewedAt?: string;
  removedAt?: string;
  removedBy?: { id: string; name?: string };
  removeReason?: string;
  fileKept: boolean;
  canRemove: boolean;
}

export interface ChatImportAnswer {
  chatImport: PublicChatImport;
  accepted?: AcceptedFromImport[];
}

export interface ImportedMessage {
  id: string;
  chatImportId: string;
  sentAt: string;
  senderLabel: string;
  senderRole: ChatSenderRole;
  body: string;
  marker?: ChatMarker;
  edited?: boolean;
}

export interface ImportedMessagesPage {
  messages: ImportedMessage[];
  nextCursor: string | null;
}
