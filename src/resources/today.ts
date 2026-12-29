import { BriefLine, DailyReason, FollowUpWhen } from "@/utils/enum";
import { joinList } from "@/utils/format";
import { messageOpening } from "@/resources/messagesCard";

const count = (number: number, one: string, many: string) => `${number} ${number === 1 ? one : many}`;

const REASON_COUNT: Record<DailyReason, (number: number) => string> = {
  [DailyReason.InspectionToday]: (number) => count(number, "inspection today", "inspections today"),
  [DailyReason.NewBuyer]: (number) => count(number, "new buyer", "new buyers"),
  [DailyReason.FollowUpOverdue]: (number) => count(number, "overdue follow-up", "overdue follow-ups"),
  [DailyReason.InstalmentOverdue]: (number) => count(number, "buyer behind on payments", "buyers behind on payments"),
  [DailyReason.FollowUpToday]: (number) => count(number, "follow-up today", "follow-ups today"),
  [DailyReason.InspectionOutcome]: (number) => count(number, "inspection to record", "inspections to record"),
  [DailyReason.InspectionTomorrow]: (number) => count(number, "inspection tomorrow", "inspections tomorrow"),
  [DailyReason.NoNextStep]: (number) => count(number, "buyer with no next step", "buyers with no next step"),
};

export const BRIEF_LABELS: Record<BriefLine, string> = {
  [BriefLine.Budget]: "Budget",
  [BriefLine.InterestedIn]: "Interested in",
  [BriefLine.LastContact]: "Last contact",
  [BriefLine.NextInspection]: "Next inspection",
  [BriefLine.Overdue]: "Overdue",
  [BriefLine.Summary]: "Summary",
};

export const WHEN_LABELS: Record<FollowUpWhen, string> = {
  [FollowUpWhen.Tomorrow]: "Tomorrow",
  [FollowUpWhen.InThreeDays]: "In 3 days",
  [FollowUpWhen.NextWeek]: "Next week",
};

export const todayContent = {
  ...messageOpening,
  title: "Today",
  // Owner/Admins: their own list, and someone else's by name.
  ownList: "My list for today",
  listOf: (name: string) => `${name}'s list for today`,
  loading: "Working out today's list…",
  toDo: (day: string, total: number) => `${day} · ${total === 0 ? "nothing to do" : `${total} to do`}`,
  counts: (counts: Partial<Record<DailyReason, number>>) =>
    joinList(Object.values(DailyReason).flatMap((reason) => (counts[reason] ? [REASON_COUNT[reason](counts[reason]!)] : []))),
  listLabel: "To do today",
  more: "Show 20 more",
  showing: (shown: number, total: number) => `Showing ${shown} of ${total}`,
  laterToday: "Later today",
  laterTodayHint: "You've been in touch. They come back to the list at the time of the visit.",
  noNextStep: "No next step",
  noNextStepHint: "Nothing is planned with these buyers. They don't count towards today's list.",
  noNextStepShowing: (shown: number, total: number) => (total > shown ? `Showing ${shown} of ${total}, longest waiting first` : count(total, "buyer", "buyers")),
  emptyTitle: "Nothing due today",
  emptyWithSteps: (total: number) => `${count(total, "buyer has", "buyers have")} no next step. Plan a few now?`,
  empty: "Follow-ups, inspections and overdue instalments will show here on their day.",
  firstDayTitle: "Buyers given to you will appear here",
  firstDay: "Add a buyer you're talking to, or ask your Owner/Admin to assign some.",
  firstDayOwner: "Buyers assigned to you, and buyers nobody has yet, will show here.",
  optedOut: (date?: string) => (date ? `Asked not to be contacted (${date})` : "Asked not to be contacted"),
  noRep: "No rep",
  theirTime: (time: string) => `It's ${time} for this buyer`,
  moved: (times: number) => `Moved ${times} times since last contact`,
  // The Owner's picker and lines.
  picker: "Whose list",
  mine: "My list",
  person: (name: string, buyers: number) => `${name} (${count(buyers, "buyer", "buyers")})`,
  noAccess: (name: string, buyers: number) => `${name} (no longer has access, ${count(buyers, "buyer", "buyers")})`,
  teamLines: "Buyers who need someone",
  noRepOverdue: (buyers: number, amount: string) => `${count(buyers, "buyer with no rep has", "buyers with no rep have")} ${amount} overdue`,
  noRepImported: (buyers: number) => count(buyers, "imported buyer has no rep", "imported buyers have no rep"),
  withoutAccess: (buyers: number, name: string) => `${count(buyers, "buyer belongs", "buyers belong")} to ${name}, who no longer has access`,
  openToday: "Today's list",
  // An open row.
  stage: "Stage",
  brief: "What to know",
  gone: "Nothing is due for this buyer any more.",
  next: "Go on",
  buyerPage: "Open buyer's page",
  call: "Call",
  later: "Later",
  addPhone: "Add a phone number",
  howDidItGo: "How did it go?",
  giveToRep: "Give to a rep",
  checkPayment: "Check the payment",
  askManager: "Ask your manager to check the payment.",
  turnOnReminders: (name: string) => `Turn on reminders for ${name}`,
  remindersOn: "Reminders are on for this buyer.",
  chooseDate: "Choose a date to look again",
  openInspection: "Open the inspection",
  checkVisit: "Check with your manager whether the visit still holds.",
  noMessage: "No message can be sent to this buyer.",
  setNextStep: "Set next step",
  moveInspection: "Move or cancel it",
  close: "Close",
  // The next follow-up.
  nextFollowUp: "Next follow-up",
  keep: (day: string, words: string) => `Keep ${day}: ${words}`,
  keepNoDate: (words: string) => `Keep: ${words}`,
  suggested: (day: string) => `${day} (suggested)`,
  dayOf: (label: string, day: string) => `${label}, ${day}`,
  pickDate: "Pick a date",
  noFollowUp: "No follow-up",
  what: "What to do",
  date: "Date",
  whatMissing: "Please write what to do.",
  dateMissing: "Please choose a day from today on.",
  save: "Save",
  // Later and Set next step: tapping a day saves.
  laterTitle: (name: string) => `When will you look at ${name} again?`,
  stepTitle: (name: string) => `Next step with ${name}`,
  tapDay: "Tap a day to save.",
  laterSaved: (name: string) => `${name} moved to another day.`,
  stepSaved: (name: string) => `Next step saved for ${name}.`,
  // After a call.
  callTitle: (name: string) => `Did ${name} answer?`,
  answered: "Yes, we spoke",
  noAnswer: "No answer",
  answeredSaved: "Call saved.",
  noAnswerSaved: "Saved: no answer. The buyer stays on your list.",
  callNote: "This opens your phone. Come back here to say how it went.",
  callNow: "Call now",
  // How did it go?
  outcomeTitle: (name: string) => `How did it go with ${name}?`,
  came: "They came",
  didNotCome: "If they didn't come",
  noShow: "No-show",
  noShowSaved: "Marked as a no-show.",
  outcomeSaved: "Inspection saved.",
  alreadyPlanned: (day: string, words: string) => `Already planned for ${day}: ${words}. A follow-up written here replaces it.`,
  // Give to a rep.
  repTitle: (name: string) => `Who will look after ${name}?`,
  me: "Me",
  given: (name: string, rep: string) => `${name} is now with ${rep}.`,
  // Cleared.
  clearedTitle: "You're clear for today",
  cleared: (done: number) => `${count(done, "buyer", "buyers")} dealt with since you opened this page.`,
};
