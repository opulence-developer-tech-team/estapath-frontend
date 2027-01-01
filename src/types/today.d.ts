import { BriefLine, BuyerStage, ContactStop, DailyAction, DailyReason, DailySection, DraftSource, DraftState, FollowUpChoice, FollowUpWhen, MessageAnswer, MessageChannel, MessageLanguage, MessagePurpose, DayPurpose, PaperPurpose, TourCard } from "@/utils/enum";
import { ReceiptToTell } from "@/types/issuedReceipt";

// Mirrors IPublicDailyList in estapath-backend/src/dailyList/interface.ts.
export interface DailyRowData {
  buyer: { id: string; name: string; stage: BuyerStage };
  reason: DailyReason;
  line: string;
  labels: { reason: DailyReason; text: string }[];
  note?: string;
  action: DailyAction;
  noRep: boolean;
  optedOut?: { at?: string };
  timezone?: string;
  movedTimes?: number;
  inspectionId?: string;
  // Marked as Came at a group day: only how it went is asked.
  hasCame?: boolean;
  saleId?: string;
}

export interface DailyPerson {
  id: string;
  name: string;
  active: boolean;
  buyers: number;
}

export interface DailyTeam {
  people: DailyPerson[];
  noRepOverdue: { buyers: number; overdueMinor: number; currency: string } | null;
  noRepImported: number;
  withoutAccess: DailyPerson[];
}

export interface DailyList {
  today: string;
  person: { id: string; name: string; active: boolean } | null;
  total: number;
  counts: Partial<Record<DailyReason, number>>;
  rows: DailyRowData[];
  nextCursor: string | null;
  laterToday: DailyRowData[];
  noNextStep: { count: number; rows: DailyRowData[] };
  buyers: number;
  questions: SentQuestion[];
  receiptsToTell: ReceiptToTell[];
  team?: DailyTeam;
}

export interface TodayScreenProps {
  // An Owner/Admin looking at this person's list.
  repId?: string;
}

export interface FollowUpDate {
  date: string;
  at: string;
}

export interface FollowUpDay extends FollowUpDate {
  when: FollowUpWhen;
}

export interface SeenFollowUp {
  nextAction: string;
  nextActionAt: string | null;
}

export interface FollowUp {
  current: SeenFollowUp | null;
  chosen: FollowUpChoice;
  suggested: (FollowUpDate & { nextAction: string }) | null;
  days: FollowUpDay[];
}

// Mirrors IPublicOpenRow: one buyer, read again as their row opens.
export interface OpenRowData {
  section: DailySection;
  row: DailyRowData | null;
  happened?: string;
  brief: { line: BriefLine; text: string; source?: string }[];
  purpose?: MessagePurpose;
  followUp: FollowUp;
  afterNoShow?: FollowUp;
  contact: { stop?: ContactStop; phoneE164?: string };
  message?: RowMessage;
  question?: SentQuestion;
  openedByOther?: { name: string; at: string };
}

// Mirrors IPublicMessage: the plain message, ready to send.
export interface RowMessage {
  purpose: MessagePurpose;
  kinds: MessagePurpose[];
  language: MessageLanguage;
  languages: { code: MessageLanguage; label: string }[];
  text: string;
  channel: MessageChannel;
  whatsapp?: string;
  sms?: string;
  quietUntil?: string;
  followUp: FollowUp;
}

// "Did you send it?": a message opened and not answered for.
export interface SentQuestion {
  buyer: { id: string; name: string };
  key: string;
  purpose: MessagePurpose | PaperPurpose | DayPurpose;
  channel: MessageChannel;
  openedAt: string;
  followUp: FollowUp;
}

// The phone's own copy, kept until it is answered (15 §8.2): for when the
// network fails as the link opens, or the answer can't be sent yet.
export interface KeptMessage extends SentQuestion {
  userId: string;
  words: string;
  source: DraftSource;
  edited: boolean;
  // The AI's draft that was on the page, if there was one.
  draftId?: string;
  // A receipt sent: which, and that a buyer who asked not to be contacted
  // asked for it.
  issuedReceiptId?: string;
  statementId?: string;
  // A message about a group day: which, and its version as they were told it.
  inspectionDayId?: string;
  dayVersion?: number;
  buyerAsked?: boolean;
  answered?: { answer: MessageAnswer; followUp?: FollowUpInput };
}

// Mirrors IPublicDraft, and what became of it on this page.
export interface DraftAnswer {
  draft: { id: string; text: string } | null;
  used: boolean;
  // The page stopped waiting; a late one is only offered.
  waited: boolean;
}

export interface MessageDraftState {
  state: DraftState;
  draft: DraftAnswer["draft"];
  use: (used: boolean) => void;
  // The person began on the message: nothing changes it but them.
  touch: () => void;
  // The words changed a moment ago: Send and Copy are off.
  justSwapped: boolean;
}

export interface RowQuery {
  purpose?: MessagePurpose;
  language?: MessageLanguage;
}

export interface OpenRowState {
  data: OpenRowData | null;
  // When this phone asked for what it shows now (its own clock).
  checkedAt: number;
  isLoading: boolean;
  error: string | null;
  load: (query?: RowQuery) => void;
}

export interface MessagePanelProps {
  buyer: { id: string; name: string };
  message: RowMessage;
  state: OpenRowState;
  onAsk: (question: SentQuestion) => void;
}

export interface DraftLineProps {
  ai: MessageDraftState;
  edited: boolean;
  // They had typed something before looking at the AI's words.
  hasOwn: boolean;
  onShow: () => void;
  onLeave: () => void;
}

export interface SentSheetProps {
  question: SentQuestion | null;
  // Sent: the buyer was contacted. Otherwise nothing was logged.
  onAnswered: (question: SentQuestion, sent: boolean, message: string) => void;
  onClose: () => void;
}

// What is sent with a call or a no-show.
export interface FollowUpInput {
  choice: FollowUpChoice;
  nextAction?: string;
  nextActionAt?: string;
  seen?: { nextAction: string | null; nextActionAt: string | null };
}

export interface DailyRowProps {
  row: DailyRowData;
  locale?: string;
  // "Now" for the buyer's local time: when the list was read.
  now: number;
  open: boolean;
  onToggle: () => void;
  team?: DailyTeam;
  ahead?: string;
  // The record changed: the row goes, or comes back with its next reason.
  onCleared: (message: string) => void;
  // Something was saved but the row stays: only the list is read again.
  onRefresh: () => void;
  onAsk: (question: SentQuestion) => void;
}

export interface OpenRowProps {
  row: DailyRowData;
  team?: DailyTeam;
  // The next buyer to write to: their wording is asked for meanwhile.
  ahead?: string;
  onCleared: (message: string) => void;
  onRefresh: () => void;
  onAsk: (question: SentQuestion) => void;
}

export interface SheetProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

// The choice being made (useFollowUp): "keep", "none", "pick" or a date.
export interface FollowUpState {
  followUp: FollowUp;
  value: string;
  words: string;
  picked: string;
  error: string | null;
  setValue: (value: string) => void;
  setWords: (words: string) => void;
  setPicked: (date: string) => void;
  // What to send, or null with the error shown.
  read: () => FollowUpInput | null;
}

export interface FollowUpPickerProps {
  state: FollowUpState;
}

// A sheet of an open row: what it needs, and what it says when it is done.
export interface RowSheetProps {
  row: DailyRowData;
  data: OpenRowData;
  // stays: saved, but the buyer is still due (a call nobody answered).
  onDone: (message: string, stays?: boolean) => void;
  // The follow-up changed meanwhile: the row is read again.
  onStale: () => void;
}

export interface OutcomeSheetProps extends RowSheetProps {
  onRecorded: (message: string, purpose: MessagePurpose) => void;
  onClose: () => void;
}

export interface RepSheetProps {
  row: DailyRowData;
  team: DailyTeam;
  onDone: (message: string) => void;
}

export interface TeamLinesProps {
  team: DailyTeam;
  locale?: string;
}

export interface PersonPickerProps {
  team: DailyTeam;
  repId?: string;
}

// A sales rep's tour (doc 19 §C).
export interface TourSheetProps {
  onClose: () => void;
}

export interface LaterTourProps extends TourSheetProps {
  // From "Show me around", not by itself.
  asked: boolean;
}

export interface TourPictureProps {
  card: TourCard;
  currency: string;
  locale?: string;
}
