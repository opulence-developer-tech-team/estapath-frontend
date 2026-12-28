import { PaperMessage } from "@/types/issuedReceipt";
import { ContactStop, InspectionStatus } from "@/utils/enum";
import { AddResult, DayMark, EarlierVisit, GateFound, InspectionDayStatus } from "@/utils/paperEnum";

// Mirrors IPublicInspectionDay in estapath-backend/src/inspectionDay/interface.ts.
export interface GroupDay {
  id: string;
  estate: { id: string; name: string };
  startsAt: string;
  timezone: string;
  meetingPoint: string;
  inCharge: { id: string; name: string };
  seats?: number;
  seatsTaken: number;
  note?: string;
  status: InspectionDayStatus;
  cancelReason?: string;
  closedAt?: string;
  // Changed or cancelled, and still to come.
  changedAt?: string;
  stillToClose: boolean;
  // Its date has come, and it is open.
  isMarking: boolean;
  version: number;
}

export interface GroupDayBuyer {
  inspectionId: string;
  // Another rep's buyer has only the last 3 digits of the number (17 §B3).
  buyer: { id: string; name: string; phoneE164?: string; phoneEnd?: string; optedOut?: boolean };
  isOwn: boolean;
  assignedTo?: string;
  status: InspectionStatus;
  isOnDay: boolean;
  guests: number;
  arrivedUnbooked: boolean;
  mark?: { at: string; by?: string };
  isWrittenDown: boolean;
  needsOutcome: boolean;
}

export interface GroupDayFigures {
  bookedBefore: number;
  arrivedUnbooked: number;
  came: number;
  peopleWhoCame: number;
  didNotCome: number;
  notMarked: number;
  cancelled: number;
  boughtSince: number;
  withoutOutcome: number;
}

export interface GroupDayData {
  day: GroupDay;
  can: { canChange: boolean; canClose: boolean; canMarkAll: boolean; canReopen: boolean };
  buyers: GroupDayBuyer[];
  asked: DayPerson[];
  toTell: DayPersonToTell[];
  figures: GroupDayFigures;
  // Other reps' buyers nobody has marked, for the person in charge.
  othersNotMarked: number;
  gate?: { id: string; name: string };
}

// Asked, and not on the list (17 §B2).
export interface DayPerson {
  buyer: { id: string; name: string };
  assignedTo?: string;
  askedAt?: string;
}

// Coming or Asked when the day last changed, and not told yet (17 §B5).
export interface DayPersonToTell extends DayPerson {
  isComing: boolean;
  stop?: ContactStop;
}

// Mirrors IPublicDayMessage.
export interface DayMessageData {
  dayVersion: number;
  isToTell: boolean;
  message: PaperMessage;
}

export interface DayMessagesProps {
  dayId: string;
  // Whose message is open; none when it is closed.
  person: DayPerson["buyer"] | null;
  onClose: () => void;
  // Said to have been sent, or told some other way.
  onChanged: (message: string) => void;
}

export interface DayPeopleProps {
  data: GroupDayData;
  showRep: boolean;
  onMessage: (buyer: DayPerson["buyer"]) => void;
  onChanged: (message: string) => void;
}

export interface GroupDaysData {
  days: GroupDay[];
}

export interface AddedBuyer {
  buyerId: string;
  result: AddResult;
  visitAt?: string;
}

// A buyer ticked on the Add buyers page.
export interface ChosenBuyer {
  id: string;
  name: string;
  guests: number;
}

// One answer, with the buyer's name for the screen.
export interface AddedLine extends ChosenBuyer {
  result: AddResult;
  visitAt?: string;
  choice: EarlierVisit;
}

export interface GroupDayFormProps {
  // The day to change; none makes a new one.
  day?: GroupDay;
  onSaved: (day: GroupDay) => void;
}

export interface GroupDayRowProps {
  day: GroupDay;
}

export interface DayBuyerSheetProps {
  dayId: string;
  row: GroupDayBuyer | null;
  onClose: () => void;
  onChanged: (message: string) => void;
}

// A tap kept on this phone: ids, the mark and the time by the phone's own
// clock. No name and no number (17 §B4).
export interface WaitingMark {
  key: string;
  userId: string;
  dayId: string;
  buyerId: string;
  mark: DayMark;
  seen: InspectionStatus;
  tappedAt: number;
  // It can't be saved, and why: shown until the person has read it.
  refused?: string;
}

// Somebody else marked this buyer first: the question to the person.
export interface MarkQuestion {
  buyerId: string;
  mark: DayMark;
  seen: InspectionStatus;
  text: string;
}

export interface FoundAtGate {
  found: GateFound;
  buyer?: { id: string; name: string };
  assignedTo?: string;
}

export interface DayBuyerRowProps {
  day: GroupDay;
  row: GroupDayBuyer;
  waiting?: WaitingMark;
  showRep: boolean;
  isUndoing: boolean;
  onMark: (mark: DayMark) => void;
  onUndo: () => void;
  onEdit: () => void;
  onOutcome: () => void;
}

export interface DaySheetProps {
  data: GroupDayData;
  open: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}

export interface CloseDaySheetProps extends DaySheetProps {
  waiting: number;
}
