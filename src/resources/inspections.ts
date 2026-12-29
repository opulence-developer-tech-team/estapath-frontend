import { OutcomeField } from "@/utils/enum";
import { inspectionCardContent } from "@/resources/inspectionsCard";

export const inspectionsContent = {
  ...inspectionCardContent,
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
  interest: "Interest",
  chooseInterest: "Choose…",
  objections: "Concerns raised (optional)",
  objectionsHint: "One per line, for example Road access.",
  notes: "Notes (optional)",
  followUp: "Follow-up (optional)",
  followUpHint: "Becomes the buyer's next action.",
  followUpAt: "Follow-up date",
  saveOutcome: "Save outcome",
  leaveDay: "This visit is on a group day. Changing it takes the buyer off that day and frees their seats. Change it?",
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
};

// 5d: why Fill in with AI left a field empty.
export const DROPPED_LINES: Record<OutcomeField, string> = {
  [OutcomeField.InterestLevel]: "Interest left empty: choose it yourself.",
  [OutcomeField.Objections]: "Some concerns were left out: they had a figure that isn't in your note.",
  [OutcomeField.Notes]: "Notes left empty: they had a figure that isn't in your note.",
  [OutcomeField.NextAction]: "Follow-up left empty: it had a figure that isn't in your note.",
  [OutcomeField.NextActionAt]: "Follow-up date left empty: it wasn't after today.",
};
