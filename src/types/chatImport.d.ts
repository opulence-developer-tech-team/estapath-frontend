import { PublicBuyer } from "@/types/buyer";
import { AiSuggestionStatus, BuyerStage, ChatDetailField, ChatFlagSource, ChatFlagType, ChatImportSource, ChatImportStatus, ChatMarker, ChatReadProblem, ChatSenderRole, ChatSuggestionKind, DateOrder, DateOrderFrom, LostReason } from "@/utils/enum";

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
  readProblem?: ChatReadProblem;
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
  suggestionsLeftOut: number;
  summaryLeftOut: boolean;
  // Cards or a stage's reason left out for a figure not in the chat, or a next action with a price.
  figuresLeftOut: number;
  suggestions?: ChatSuggestion[];
}

// 5d slice 3: one card on the review screen (IPublicChatSuggestion).
export interface ChatQuote {
  eventId: string;
  senderRole: ChatSenderRole;
  senderLabel: string;
  at: string;
  text: string;
  source: ChatFlagSource;
  // The message's import was removed: text is "Message removed".
  removed?: boolean;
}

export interface ChatProposal {
  text?: string;
  stage?: BuyerStage;
  lostReason?: LostReason;
  nextAction?: string;
  nextDay?: string;
  field?: ChatDetailField;
  value?: unknown;
  display?: string;
  flagType?: ChatFlagType;
  claimMinor?: number;
}

export interface ChatSuggestionEdit {
  text?: string;
  stage?: BuyerStage;
  lostReason?: LostReason;
  lostNote?: string;
  nextAction?: string;
  nextActionAt?: string | null;
  value?: unknown;
}

export interface ChatSuggestion {
  id: string;
  kind: ChatSuggestionKind;
  status: AiSuggestionStatus;
  proposal: ChatProposal;
  before?: unknown;
  quotes: ChatQuote[];
  confidence?: number;
  why?: string;
  edited?: ChatSuggestionEdit;
  decidedAt?: string;
  decidedBy?: { id: string; name?: string };
  expiresAt: string;
  // The card cites a removed message: its words were left out by the server.
  fromRemoved?: boolean;
  // The Current value held a removed import's words: `before` is the server's "Left out: …" line (final fix 1.2).
  beforeRemoved?: boolean;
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

// What the web server reads for the imported messages (18 Part C).
export type ImportedMessagesData = [{ buyer: PublicBuyer }, ImportedMessagesPage, { imports: PublicChatImport[] }];
