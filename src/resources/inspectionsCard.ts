import { InspectionStatus, InspectionType, InterestLevel } from "@/utils/enum";

// A visit in a list and its labels; the forms are in inspections.ts.

export const INSPECTION_TYPE_LABELS: Record<InspectionType, string> = {
  [InspectionType.Physical]: "Site visit",
  [InspectionType.Video]: "Video tour",
};

export const INSPECTION_STATUS_LABELS: Record<InspectionStatus, string> = {
  [InspectionStatus.Scheduled]: "Booked",
  [InspectionStatus.Completed]: "Completed",
  [InspectionStatus.NoShow]: "No-show",
  [InspectionStatus.Cancelled]: "Cancelled",
};

export const INTEREST_LABELS: Record<InterestLevel, string> = {
  [InterestLevel.High]: "Very interested",
  [InterestLevel.Medium]: "Interested",
  [InterestLevel.Low]: "Not very interested",
  [InterestLevel.None]: "Not interested",
};

export const inspectionCardContent = {
  listLabel: "Inspections",
  cardTitle: "Inspections",
  none: "No inspections yet.",
  book: "Book inspection",
  cancel: "Close",
  change: "Change",
  done: "Completed",
  noShow: "No-show",
  cancelInspection: "Cancel it",
  confirmNoShow: "Mark this inspection as a no-show?",
  cancelReason: "Why was it cancelled?",
  confirmCancel: "Cancel inspection",
  outcomeTitle: "How did it go?",
  handledByLine: (name: string) => `With ${name}`,
  interestLine: (label: string) => `Interest: ${label}`,
  groupDay: "On a group day. Open the day",
  concernsLine: (list: string) => `Concerns: ${list}`,
  cancelledBecause: (reason: string) => `Cancelled: ${reason}`,
  yourNoteLine: "Your note",
  filledWithAiLine: "Filled in with Estapath AI from the rep's note",
};
