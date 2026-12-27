// UI-M B3: the one-line supporting text under every card whose figure isn't
// obvious from its title. Each says exactly what is counted, in plain words,
// and matches how the API counts it (estapath-backend/src/dashboard,
// src/collections, src/sale, src/payment). Self-explanatory cards (a price,
// a buyer's details, a receipt) have none. Listed in
// estapath-backend/docs/design/ui-m/README.md.
export const cardDescriptions = {
  // Home dashboard: key numbers. "You" figures cover a rep's assigned buyers.
  newThisMonth: (since: string, isOwner: boolean) =>
    `${isOwner ? "Buyers" : "Your buyers"} whose first enquiry was on or after ${since}, whatever their stage now.`,
  // Phase 7 (16 §2.4): the card and its list count the same people.
  newThisMonthRule: (isOwner: boolean) => (isOwner ? "Imported buyers aren't counted." : "Counts buyers you were the first sales rep to have. Imported buyers aren't counted."),
  inspectionsThisWeek: (from: string, to: string, isOwner: boolean) =>
    `${isOwner ? "Visits" : "Visits for your buyers"} booked ${from} to ${to}, done or still to come; cancelled ones aren't counted.`,
  collectedThisMonth: (since: string) => `Confirmed payments paid on or after ${since}, less anything reversed.`,
  byStage: (isOwner: boolean) => (isOwner ? "Every buyer in the company, by the stage they're at now." : "Your assigned buyers, by the stage they're at now."),

  // Home dashboard: needs attention.
  overdueNextActions: "Buyers whose next action was due before today. Lost buyers aren't counted.",
  overdueInstalments: "Sales with an instalment past its due date and unpaid, unless a payment waiting to be verified covers it.",
  inspectionsToday: "Visits booked for today that are still to happen.",
  unassigned: "Buyers with no sales rep. Lost buyers aren't counted.",

  // Collections.
  collected: (since: string) => `Confirmed payments paid on or after ${since}, less anything reversed.`,
  overdue: "Unpaid instalments past their due date on active sales, except where a payment waiting to be verified covers them.",
  dueNext7: (to: string) => `Unpaid instalments falling due from today to ${to}.`,
  dueNext30: (to: string) => `Unpaid instalments falling due from today to ${to}, including the next 7 days.`,
  overdueList: "Active sales with an unpaid instalment past its due date, most overdue first. Open one to see the sale and record a payment.",

  // A sale.
  salePaid: "Confirmed money on this sale's deposit and instalments.",
  saleBalance: "The price less what is paid.",
  saleOverdue: "Unpaid instalments whose due date has passed.",
  asOf: "The sale's figures at the end of a past day: as the books said then, or with the corrections made since.",

  // The buyer page: money held on the buyer.
  heldOnBuyer: "Confirmed money from this buyer that isn't on any sale yet. Payments waiting to be verified aren't counted.",

  // The payment page.
  paymentFigures: "Where this payment's confirmed money went: instalments, credit on the sale, held on the buyer, or returned.",
} as const;
