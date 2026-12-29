import { BadgeTone } from "@/utils/enum";
import { InstalmentStanding } from "@/utils/paperEnum";

// A buyer's statement (17 §A5). The statement's own words come from the
// server, so the screen, the file and the message can't differ.
export const STANDING_BADGES: Record<InstalmentStanding, BadgeTone> = {
  [InstalmentStanding.Paid]: BadgeTone.Good,
  [InstalmentStanding.PartPaid]: BadgeTone.Pending,
  [InstalmentStanding.Overdue]: BadgeTone.Overdue,
  [InstalmentStanding.DueThatDay]: BadgeTone.Pending,
  [InstalmentStanding.NotDueYet]: BadgeTone.Neutral,
};

export const statementsContent = {
  back: "Back to the buyer",
  backToCollections: "Back to Collections",
  title: "Statement for the buyer",
  description: "What they bought, what they paid and what is left, on the day you choose.",
  loading: "Working out the statement…",
  day: "As at",
  chooseDay: "Choose the day",
  show: "Show",
  // Making it, to give it
  make: "Make the statement to share",
  makeHint: "Read it below first. Making it records the day, the totals and your name.",
  makeAgain: "Make it again",
  changed: "This buyer's account has changed since the statement was made. Make it again before you share it.",
  checkingAgain: "Checking that nothing has changed. Tap again in a moment.",
  share: "Share the statement",
  download: "Download the statement",
  headline: (asAt: string) => `Statement of account. ${asAt}.`,
  fileName: (asOf: string) => `Statement ${asOf}.pdf`,
  shareTitle: "Give it to the buyer",
  // The statement
  instalments: "Instalments",
  paidInstalments: (count: number) => (count === 1 ? "Show 1 paid instalment" : `Show ${count} paid instalments`),
  paidOf: (paid: string, amount: string) => `${paid} of ${amount} paid`,
  payments: "Payments",
  reference: (reference: string) => `Reference ${reference}`,
  receipt: (number: string) => `Receipt ${number}`,
  corrections: "Corrections",
  held: "Held for you",
  checking: "Payments we are still checking",
} as const;
