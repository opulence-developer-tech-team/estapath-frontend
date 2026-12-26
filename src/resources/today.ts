import { DailyReason } from "@/utils/enum";
import { joinList } from "@/utils/format";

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

export const todayContent = {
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
};
