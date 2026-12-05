import { InspectionStatus, InspectionType, InterestLevel } from "@/utils/enum";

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

export const inspectionsContent = {
  title: "Inspections",
  ownerDescription: "Site visits and video tours booked with buyers, soonest first.",
  repDescription: "Site visits and video tours with your buyers, soonest first.",
  loading: "Loading inspections…",
  empty: "No inspections booked. Book one from a buyer's page.",
  listLabel: "Inspections",
  today: "Today",
  tomorrow: "Tomorrow",
  later: "Later",
  earlier: "Still to close",
  cardTitle: "Inspections",
  none: "No inspections yet.",
  book: "Book inspection",
  estate: "Estate",
  chooseEstate: "Choose…",
  unit: "Plot or unit (optional)",
  anyUnit: "Not decided",
  type: "Kind",
  when: "When",
  whenHint: (zone: string) => `Your company's time (${zone}).`,
  handledBy: "Handled by",
  save: "Book",
  saveChange: "Save change",
  cancel: "Close",
  change: "Change",
  done: "Completed",
  noShow: "No-show",
  cancelInspection: "Cancel it",
  confirmNoShow: "Mark this inspection as a no-show?",
  cancelReason: "Why was it cancelled?",
  confirmCancel: "Cancel inspection",
  outcomeTitle: "How did it go?",
  interest: "Interest",
  chooseInterest: "Choose…",
  objections: "Concerns raised (optional)",
  objectionsHint: "One per line, for example Road access.",
  notes: "Notes (optional)",
  followUp: "Follow-up (optional)",
  followUpHint: "Becomes the buyer's next action.",
  followUpAt: "Follow-up date",
  saveOutcome: "Save outcome",
  handledByLine: (name: string) => `With ${name}`,
  interestLine: (label: string) => `Interest: ${label}`,
  concernsLine: (list: string) => `Concerns: ${list}`,
  cancelledBecause: (reason: string) => `Cancelled: ${reason}`,
  openBuyer: (name: string) => `Open ${name}`,
};
