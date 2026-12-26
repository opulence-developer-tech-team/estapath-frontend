import { BriefLine, BuyerStage, ContactStop, DailyAction, DailyReason, DailySection, FollowUpChoice, FollowUpWhen, MessagePurpose } from "@/utils/enum";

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

export interface SeenFollowUp {
  nextAction: string;
  nextActionAt: string | null;
}

export interface FollowUp {
  current: SeenFollowUp | null;
  chosen: FollowUpChoice;
  suggested: (FollowUpDate & { nextAction: string }) | null;
  days: (FollowUpDate & { when: FollowUpWhen })[];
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
  // The record changed: the row goes, or comes back with its next reason.
  onCleared: (message: string) => void;
  // Something was saved but the row stays: only the list is read again.
  onRefresh: () => void;
}

export interface OpenRowProps {
  row: DailyRowData;
  team?: DailyTeam;
  onCleared: (message: string) => void;
  onRefresh: () => void;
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
