import { AddResult, EarlierVisit, InspectionDayStatus, InspectionStatus } from "@/utils/enum";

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
  stillToClose: boolean;
  version: number;
}

export interface GroupDayBuyer {
  inspectionId: string;
  buyer: { id: string; name: string; phoneE164?: string; optedOut: boolean };
  assignedTo?: string;
  status: InspectionStatus;
  isOnDay: boolean;
  guests: number;
  arrivedUnbooked: boolean;
}

export interface GroupDayData {
  day: GroupDay;
  can: { canChange: boolean; canClose: boolean; canMarkAll: boolean };
  buyers: GroupDayBuyer[];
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
