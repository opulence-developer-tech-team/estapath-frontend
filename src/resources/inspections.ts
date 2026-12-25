import { InspectionStatus, InspectionType, InterestLevel, OutcomeField } from "@/utils/enum";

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
  // A follow-up becomes the buyer's next action, which needs its date.
  followUpNeedsDate: "Choose the follow-up date, or clear the follow-up.",
  // 5d (13 §8): Fill in with AI from the rep's note.
  yourNote: "Your note (optional)",
  // Decision 2.1 (final fixes): the note is saved without these numbers.
  yourNoteHint: "What happened, in your own words. Account, card, BVN and NIN numbers are removed when you save.",
  fillWithAi: "Fill in with AI",
  fillHint: "Estapath AI fills in the form below from your note. You check it, then save.",
  noteFirst: "Type a short note first.",
  filled: "Estapath AI filled in the form from your note. Check each field before you save.",
  filledByAi: "Filled in by AI — check it",
  stillByHand: "You can still fill in the form yourself and save it.",
  unitsLiked: "Plots or units they liked",
  unitsNotFound: (list: string) => `Not found in this estate: ${list}`,
  yourNoteLine: "Your note",
  filledWithAiLine: "Filled in with Estapath AI from the rep's note",
};

// 5d: why Fill in with AI left a field empty.
export const DROPPED_LINES: Record<OutcomeField, string> = {
  [OutcomeField.InterestLevel]: "Interest left empty: choose it yourself.",
  [OutcomeField.Objections]: "Some concerns were left out: they had a figure that isn't in your note.",
  [OutcomeField.Notes]: "Notes left empty: they had a figure that isn't in your note.",
  [OutcomeField.NextAction]: "Follow-up left empty: it had a figure that isn't in your note.",
  [OutcomeField.NextActionAt]: "Follow-up date left empty: it wasn't after today.",
};
