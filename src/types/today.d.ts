import { BuyerStage, DailyAction, DailyReason } from "@/utils/enum";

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

export interface DailyRowProps {
  row: DailyRowData;
  locale?: string;
  // "Now" for the buyer's local time: when the list was read.
  now: number;
}

export interface TeamLinesProps {
  team: DailyTeam;
  locale?: string;
}

export interface PersonPickerProps {
  team: DailyTeam;
  repId?: string;
}
