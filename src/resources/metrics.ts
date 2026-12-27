import { SOURCE_LABELS } from "@/resources/buyers";
import { AiAnswers, MetricWords } from "@/types/metrics";
import { AiSuggestionKind, BaselineField, BuyerSource, MetricKey, PerformanceSection, PeriodChoice, RateStep, UpIs } from "@/utils/enum";

const plural = (count: number, one: string, many: string) => `${count.toLocaleString("en")} ${count === 1 ? one : many}`;

// Every figure's name and what it means, in the words of 16 §2.
export const METRICS: Record<MetricKey, MetricWords> = {
  [MetricKey.Enquiries]: {
    label: "Enquiries",
    definition: ["People who got in touch for the first time, by the day they enquired.", "Imported buyers aren't counted: the file doesn't say when they enquired.", "For a rep: the buyers they were the first sales rep to have, even if an Owner/Admin had them before or someone else has them now."],
  },
  [MetricKey.Qualified]: {
    label: "Qualified buyers",
    short: "Qualified",
    definition: [
      "Buyers who reached Qualified, or any stage past it, for the first time. Each buyer counts once.",
      "Booking a visit moves a buyer past Qualified, so it counts too.",
      "Moved back to Enquiry or Contacted the same day: taken as a mistake, and not counted.",
      "For a rep: the buyers they had at that moment.",
    ],
  },
  [MetricKey.InspectionsBooked]: {
    label: "Inspections booked",
    short: "Booked",
    definition: ["Visits put in the diary, by the day they were booked.", "One later moved to another day is one booking. One later cancelled still counts, because it was booked.", "For a rep: the visits they handle."],
  },
  [MetricKey.InspectionsCompleted]: {
    label: "Inspections completed",
    short: "Completed",
    definition: ["Visits the buyer came to, by the day of the visit.", "No-shows and cancelled visits aren't counted.", "For a rep: the visits they handled."],
  },
  [MetricKey.NoShows]: { label: "No-shows", definition: ["Visits the buyer didn't come to, by the day of the visit."] },
  [MetricKey.Purchases]: {
    label: "Purchases",
    definition: ["Sales recorded, by the sale date. A buyer with two sales is two purchases.", "A sale cancelled later stays in its month and is shown under Sales cancelled.", "For a rep: the sales with their name on them."],
  },
  [MetricKey.SalesValue]: { label: "Sales value", definition: ["The agreed price of the purchases in these dates, not the money received.", "A sale cancelled later stays in its month."] },
  [MetricKey.SalesCancelled]: { label: "Sales cancelled", definition: ["Sales cancelled in these dates, whenever they were made, and their agreed price."] },
  [MetricKey.Per100]: {
    label: "Per 100 enquiries",
    definition: [
      "For every 100 enquiries, how many qualified, booked, came or bought.",
      "Counts everything that happened in these dates. The people who bought may have enquired earlier.",
      "Shown from 20 enquiries. With fewer, one person changes the rate too much.",
      "Imported buyers are left out, because their enquiry isn't counted.",
    ],
  },
  [MetricKey.FirstContact]: {
    label: "Time to first contact",
    short: "First contact",
    definition: [
      "How long people waited, from their enquiry until someone from your team really reached them: an answered call, a message sent, or a visit they came to.",
      "A call with no answer doesn't count, nor does a message later marked not sent.",
      "Nights and Sundays count, because the buyer was waiting.",
      "Walk-ins and phone calls aren't timed: the enquiry was the contact.",
      "For a rep, the time starts when they were given the buyer.",
    ],
  },
  [MetricKey.NotYetContacted]: { label: "Not yet contacted", definition: ["People who enquired in these dates whom nobody has reached, as it stands now."] },
  [MetricKey.NotTimed]: { label: "Not timed", definition: ["Enquiries with no waiting time to measure: walk-ins, phone calls, and people your team had already spoken to when they were added."] },
  [MetricKey.OverdueFollowUps]: {
    label: "Overdue follow-ups",
    definition: ["Buyers whose next action was due before today. Lost buyers aren't counted.", "This is now, whatever dates you choose: Estapath keeps no history of it."],
  },
  [MetricKey.Collected]: {
    label: "Collected",
    definition: [
      "Confirmed payments, by the day the buyer paid.",
      "Money reversed later is taken off the day it was paid, so an earlier month can change.",
      "Refunds are shown on their own line. Payments still being checked aren't counted.",
      "For a rep: the payments of the buyers they have today.",
    ],
  },
  [MetricKey.Refunded]: { label: "Refunded", definition: ["Money paid back to buyers, by the day it was paid back."] },
  [MetricKey.KeptAfterRefunds]: { label: "Kept after refunds", definition: ["Collected less Refunded, in these dates."] },
  [MetricKey.Outstanding]: {
    label: "Outstanding",
    definition: ["What buyers still owed on their sales on the last of these dates.", "Cancelled sales aren't counted, nor sales made after that day.", "For a rep: the buyers they have today."],
  },
  [MetricKey.Overdue]: {
    label: "Overdue",
    definition: [
      "The part of Outstanding whose due date had passed.",
      "Today, sales whose overdue money is covered by payments being checked are left out, as on Collections. For a past day, and in comparisons, they are counted: Estapath doesn't keep what was being checked that day.",
      "For a rep: the buyers they have today.",
    ],
  },
  [MetricKey.OverdueBuyers]: { label: "Overdue buyers", definition: ["Buyers who owed overdue money on the last of these dates. Each counts once.", "For a rep: the buyers they have today."] },
  [MetricKey.Reminded]: { label: "Overdue buyers reminded", definition: ["Overdue buyers sent a reminder about it in these dates. Each counts once.", "For a rep: the reminders they sent."] },
  [MetricKey.PaidAfterReminder]: {
    label: "Paid after a reminder",
    definition: [
      "Overdue buyers who were reminded in these dates and made a payment in the 14 days after.",
      "They paid after the reminder. We can't know they paid because of it.",
      "A payment on the same day as the reminder isn't counted: only its date is kept, so it may have come first.",
      "For a rep: the buyers they reminded first.",
    ],
  },
  [MetricKey.WaitingToBeVerified]: { label: "Waiting to be verified", definition: ["Payments recorded and not yet confirmed. They aren't counted as collected.", "This is now, whatever dates you choose."] },
};

// "Other" also stands for "not known": the record can't tell them apart (16 §7.1).
export const SOURCE_NAMES: Record<BuyerSource, string> = { ...SOURCE_LABELS, [BuyerSource.Other]: "Other or not known", [BuyerSource.Import]: "Imported" };

export const UP_IS: Partial<Record<MetricKey, UpIs>> = {
  [MetricKey.Enquiries]: UpIs.Good,
  [MetricKey.Qualified]: UpIs.Good,
  [MetricKey.InspectionsBooked]: UpIs.Good,
  [MetricKey.InspectionsCompleted]: UpIs.Good,
  [MetricKey.Purchases]: UpIs.Good,
  [MetricKey.SalesValue]: UpIs.Good,
  [MetricKey.FirstContact]: UpIs.Bad,
  [MetricKey.Collected]: UpIs.Good,
  [MetricKey.Overdue]: UpIs.Bad,
  [MetricKey.OverdueBuyers]: UpIs.Bad,
};

const RATE_WORDS: Record<RateStep, string> = {
  [RateStep.Qualified]: "qualified",
  [RateStep.InspectionsBooked]: "inspections booked",
  [RateStep.InspectionsCompleted]: "inspections completed",
  [RateStep.Purchases]: "purchases",
};

export const metricsContent = {
  title: "Performance",
  titleRep: "My figures",
  loading: "Adding up your figures…",
  sections: { [PerformanceSection.Sales]: "Sales", [PerformanceSection.Collections]: "Collections", [PerformanceSection.Reps]: "Reps", [PerformanceSection.Sources]: "Sources", [PerformanceSection.Ai]: "AI" } satisfies Record<PerformanceSection, string>,
  sectionsLabel: "Sections",
  // Dates
  period: "Dates",
  periods: {
    [PeriodChoice.ThisMonth]: "This month",
    [PeriodChoice.LastMonth]: "Last month",
    [PeriodChoice.Last3Months]: "Last 3 months",
    [PeriodChoice.ThisYear]: "This year",
    [PeriodChoice.Custom]: "Choose dates",
  } satisfies Record<PeriodChoice, string>,
  from: "First day",
  to: "Last day",
  show: "Show these dates",
  datesMissing: "Choose a first and a last day.",
  datesOrder: "The first day can't be after the last.",
  datesFuture: "Choose dates up to today.",
  compared: (period: string, earlier: string) => `${period}, compared with ${earlier}`,
  nothingEarlier: (earlier: string) => `No figures for ${earlier}, so nothing is compared.`,
  comparedTyped: (period: string, month: string) => `${period}, compared with the figures typed for ${month}.`,
  besideTyped: (period: string, month: string) => `${period}. The figures typed for ${month} are for the whole month, so they are shown but not compared. Only the average is.`,
  nothingTyped: (period: string, month: string) => `${period}. No figures for ${month}.`,
  addTyped: "Add them to compare",
  changeTyped: "Change them",
  person: (name: string) => `Showing ${name}`,
  personNoAccess: (name: string) => `Showing ${name} (no longer has access)`,
  noRep: "Showing buyers with no rep",
  everyone: "Show everyone",
  // Comparisons
  same: (earlier: string) => `The same as ${earlier}`,
  more: (amount: string, earlier: string) => `${amount} more than ${earlier}`,
  fewer: (amount: string, earlier: string) => `${amount} fewer than ${earlier}`,
  less: (amount: string, earlier: string) => `${amount} less than ${earlier}`,
  faster: (time: string, earlier: string) => `Faster by ${time} than ${earlier}`,
  slower: (time: string, earlier: string) => `Slower by ${time} than ${earlier}`,
  wholeMonth: (month: string, amount: string) => `${month}, whole month: ${amount}`,
  endOfMonth: (month: string, amount: string) => `End of ${month}: ${amount}`,
  typedFollowUps: (month: string, typed: number, now: number) => {
    const before = `the ${typed.toLocaleString("en")} typed for ${month}`;
    return typed === now ? `The same as ${before}` : `${Math.abs(now - typed).toLocaleString("en")} ${now > typed ? "more" : "fewer"} than ${before}`;
  },
  // Charts
  enquiriesByMonth: "Enquiries by month",
  collectedByMonth: "Collected by month",
  chartNote: "Up to the last six months, whatever dates you choose. Tap a month to open it.",
  soFar: "so far",
  // Definitions
  whatIs: (label: string) => `What does ${label} mean?`,
  // Sales
  happened: "What happened",
  laterCancelled: (count: number) => `${count.toLocaleString("en")} later cancelled`,
  cancelledSales: (count: number) => plural(count, "sale", "sales"),
  noShows: (count: number) => plural(count, "no-show", "no-shows"),
  ratesFew: (enquiries: number) => (enquiries === 0 ? "No enquiries in these dates, so there is no rate." : "Not enough enquiries yet for a rate: 20 are needed."),
  rateCounts: (step: RateStep, count: number, of: number) => `${count.toLocaleString("en")} ${RATE_WORDS[step]} from ${plural(of, "enquiry", "enquiries")}`,
  rate: (step: RateStep, per100: number, count: number, of: number) => `${per100} per 100 ${RATE_WORDS[step]} (${count.toLocaleString("en")} of ${of.toLocaleString("en")})`,
  ratesNote: "Counts everything that happened in these dates. The people who bought may have enquired earlier.",
  importedPurchases: (count: number) => `${plural(count, "purchase", "purchases")} by imported buyers ${count === 1 ? "isn't" : "aren't"} in these.`,
  firstContactNone: "No one to time yet",
  average: (time: string) => `Average ${time}`,
  median: (time: string) => `Half were reached within ${time}.`,
  notYetContacted: (count: number) => `${count.toLocaleString("en")} not yet contacted`,
  notTimed: (count: number) => `${count.toLocaleString("en")} not timed`,
  now: "Now",
  nowAt: (time: string) => `As it stands now, ${time}, whatever dates you choose.`,
  // Collections
  received: "Money received",
  fromPayments: (count: number) => `From ${plural(count, "payment", "payments")}`,
  owedToday: "Owed today",
  owedOn: (day: string) => `Owed on ${day}`,
  covered: (amount: string) => `${amount} more is covered by payments being checked.`,
  countsChecked: "The comparison includes payments being checked.",
  moneyFollows: "Money follows the buyer's rep today. Sales stay with the rep who made them.",
  remindedNone: "No overdue buyer was reminded in these dates.",
  reminded: (count: number) => `${plural(count, "overdue buyer was", "overdue buyers were")} reminded.`,
  paidAfter: (count: number) => `${count === 0 ? "None" : count.toLocaleString("en")} paid within 14 days after.`,
  stillOpen: (count: number, isComparable: boolean) => {
    const who = count === 0 ? "a reminder is" : `${plural(count, "buyer is", "buyers are")}`;
    const text = `${who} still inside ${count === 0 ? "its" : "the"} 14 days.`;
    return isComparable ? `Not compared yet: ${text}` : text;
  },
  // Reps
  repsDiffer: "Reps get different buyers and different numbers of them.",
  repsOpen: "By name. Open a name to see that person's figures beside their own earlier ones.",
  personColumn: "Name",
  everyoneRow: "Everyone",
  noRepRow: "No rep",
  noAccess: "No longer has access",
  notMeasured: "None timed",
  workCaption: "Enquiries to purchases, by person",
  moneyCaption: "Money, by the buyer's rep today",
  meanings: "What the figures mean",
  emptyReps: "Each person's figures appear here as your team records enquiries, visits, sales and payments. Choose other dates to see earlier ones.",
  // Sources and campaigns
  everythingRow: "All together",
  bySource: "By source",
  bySourceNote: "By what first brought the buyer. A later click on another advert changes nothing.",
  sourceColumn: "Source",
  byCampaign: "By campaign",
  campaignColumn: "Campaign",
  noCampaignRow: "No campaign",
  removedCampaign: "Removed",
  costs: "Since each campaign began",
  costsNote: "What was spent, divided by the enquiries, completed inspections and sales it brought. The dates above don't change these: ad spend is typed as one amount. Cancelled sales aren't counted.",
  spent: "Ad spend",
  perEnquiry: "Per enquiry",
  perInspection: "Per inspection",
  perSale: "Per sale",
  noEnquiries: "No enquiries yet",
  noInspections: "No inspections yet",
  noSales: "No sales yet",
  noSpend: "No ad spend typed",
  addSpend: "Add ad spend",
  addSpendTo: (name: string) => `Add ad spend for ${name}`,
  noCampaigns: "Campaigns appear here with what each enquiry, inspection and sale cost.",
  seeCampaigns: "Open campaigns",
  // AI
  aiByKind: "By what it suggested",
  aiByKindNote: "Suggestions made in these dates. Used means someone agreed, not that it was right.",
  aiKindColumn: "Suggestion",
  aiByPerson: "By who decided",
  aiByPersonNote: "Estapath keeps who decided a suggestion, not who it was made for.",
  aiNoOne: (notAnswered: number, waiting: number) => `No one answered ${(notAnswered + waiting).toLocaleString("en")}: ${notAnswered.toLocaleString("en")} not answered in time, ${waiting.toLocaleString("en")} still waiting.`,
  aiEmpty: "When the AI reads a receipt, drafts a message or suggests a next step, what your team did with it appears here. Choose other dates to see earlier ones.",
  // First day
  emptyTitle: "Nothing in these dates yet",
  emptyOwner: "Enquiries, visits and sales appear here as your team records them. Add a buyer to start, or choose other dates.",
  emptyRep: "Your enquiries, visits and sales appear here as you record them. Add a buyer to start, or choose other dates.",
  // Figures for a month before Estapath
  earlierTitle: "Figures from before Estapath",
  earlierIntro: "Type what you know about a month before Estapath, and the month after it is compared with these figures. Leave out what you don't know: an empty box means “not known”, not 0.",
  earlierLoading: "Finding what was typed…",
  earlierMonth: "Month",
  earlierWhose: "Whose figures",
  earlierEveryone: "The whole company",
  earlierFormer: (name: string) => `${name} (no longer has access)`,
  earlierLast: (month: string) => `Months up to ${month} can be typed. Estapath has the later ones itself.`,
  earlierMeasured: (month: string, last: string) => `Estapath already has ${month}. The latest month you can type is ${last}.`,
  earlierMoney: (currency: string) => `Amounts are in ${currency}.`,
  earlierSales: "Sales",
  earlierCollections: "Collections",
  earlierSave: "Save these figures",
  earlierWhole: (label: string) => `${label}: type a whole number, or leave it empty.`,
  earlierHours: (label: string) => `${label}: type hours, such as 10 or 1.5, or leave it empty.`,
  earlierAmount: (label: string) => `${label}: type an amount, or leave it empty.`,
  earlierNothing: "Type at least one figure.",
  earlierReload: "Show the latest figures",
  // The list behind a figure
  back: (section: string) => `Back to ${section}`,
  listLoading: "Finding the records…",
  listEmpty: "Nothing in these dates.",
  listMissing: "This list doesn't exist. Open a figure to see what is behind it.",
  listTotal: (count: number, noun: [string, string], amount: string) => `${plural(count, ...noun)} ${count === 1 ? "makes" : "make"} up ${amount}`,
  anotherRep: "A buyer now with another rep",
  removedBuyer: "Removed",
  noBuyer: "No buyer yet",
  onDay: (day: string) => `On ${day}`,
  cancelledRow: "Cancelled",
  showing: (shown: number, total: number) => `Showing ${shown} of ${total}`,
  showMore: "Show more",
};

export const AI_KINDS: Record<AiSuggestionKind, string> = {
  [AiSuggestionKind.ReceiptMatch]: "Receipt reading",
  [AiSuggestionKind.DraftMessage]: "Drafted message",
  [AiSuggestionKind.ChatSummary]: "Chat summary",
  [AiSuggestionKind.NextAction]: "Next step",
  [AiSuggestionKind.BuyerFieldUpdate]: "Buyer details",
  [AiSuggestionKind.StageChange]: "Change of stage",
  [AiSuggestionKind.ChatFlag]: "Chat warning",
  [AiSuggestionKind.InspectionOutcome]: "Visit notes",
  [AiSuggestionKind.BuyerQuestion]: "Questions to ask",
};
// What the figures don't show, where it could be misread (16 §10).
export const AI_KIND_NOTES: Partial<Record<AiSuggestionKind, string>> = {
  [AiSuggestionKind.ReceiptMatch]: "Used: a payment was saved from it. An Owner still checks the payment.",
  [AiSuggestionKind.DraftMessage]: "Turned down: other words were sent. Not answered: nothing was sent, perhaps because they called.",
};
export const AI_ANSWERS: Record<keyof AiAnswers, { label: string; meaning: string }> = {
  used: { label: "Used as it was", meaning: "Someone accepted it without changing it." },
  changed: { label: "Changed, then used", meaning: "Someone corrected it first." },
  turnedDown: { label: "Turned down", meaning: "Someone looked at it and said no." },
  notAnswered: { label: "Not answered", meaning: "Its time ran out, or it was closed, before anyone decided. This isn't counted against the AI." },
  waiting: { label: "Waiting", meaning: "Someone can still decide." },
};

// The boxes for a typed month, in the order they are asked for.
export const BASELINE_LABELS: Record<BaselineField, string> = {
  [BaselineField.Enquiries]: "Enquiries",
  [BaselineField.Qualified]: "Qualified buyers",
  [BaselineField.InspectionsBooked]: "Inspections booked",
  [BaselineField.InspectionsCompleted]: "Inspections completed",
  [BaselineField.Purchases]: "Purchases",
  [BaselineField.AvgFirstContactMinutes]: "Average hours to first contact",
  [BaselineField.OverdueFollowUps]: "Overdue follow-ups at the end of the month",
  [BaselineField.Collections]: "Collected in the month",
  [BaselineField.Outstanding]: "Outstanding at the end of the month",
  [BaselineField.Overdue]: "Overdue at the end of the month",
  [BaselineField.PaidAfterReminder]: "Buyers who paid after a reminder",
};

// What one row of a list is, for its count: "3 people", "1 sale".
export const ROW_NOUN: Partial<Record<MetricKey, [string, string]>> = {
  [MetricKey.InspectionsBooked]: ["inspection", "inspections"],
  [MetricKey.InspectionsCompleted]: ["inspection", "inspections"],
  [MetricKey.NoShows]: ["inspection", "inspections"],
  [MetricKey.Purchases]: ["sale", "sales"],
  [MetricKey.SalesValue]: ["sale", "sales"],
  [MetricKey.SalesCancelled]: ["sale", "sales"],
  [MetricKey.Outstanding]: ["sale", "sales"],
  [MetricKey.Overdue]: ["sale", "sales"],
  [MetricKey.Collected]: ["payment", "payments"],
  [MetricKey.Refunded]: ["refund", "refunds"],
  [MetricKey.WaitingToBeVerified]: ["payment", "payments"],
};
export const PEOPLE: [string, string] = ["person", "people"];
export const countOf = plural;
