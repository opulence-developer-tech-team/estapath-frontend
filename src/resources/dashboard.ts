import { ROUTES } from "@/constants/auth";
import { DayPart } from "@/utils/enum";
import { joinList } from "@/utils/format";
import { accountContent } from "@/resources/account";

const DAY_PART_WORDS: Record<DayPart, string> = {
  [DayPart.Morning]: "Good morning",
  [DayPart.Afternoon]: "Good afternoon",
  [DayPart.Evening]: "Good evening",
};


export const dashboardContent = {
  ...accountContent,
  greeting: (part: DayPart, firstName: string) => `${DAY_PART_WORDS[part]}, ${firstName}`,
  loading: "Loading your figures…",
  // The one summary line under the greeting.
  summary: (overdue: number, today: number, isOwner: boolean, behind = 0) => {
    if (overdue === 0 && today === 0 && behind === 0) return isOwner ? "Nothing is overdue across your team, and no inspections today." : "Nothing is overdue, and no inspections today.";
    const parts = [
      overdue > 0 && `${overdue} ${overdue === 1 ? "follow-up is" : "follow-ups are"} overdue`,
      behind > 0 && `${behind} ${behind === 1 ? "sale has" : "sales have"} overdue instalments`,
      today > 0 && `${today} ${today === 1 ? "inspection is" : "inspections are"} booked for today`,
    ].filter((part): part is string => Boolean(part));
    return `${joinList(parts)}.`;
  },
  keyNumbers: "Key numbers",
  newThisMonth: "New buyers this month",
  inspectionsThisWeek: "Inspections this week",
  byStage: "Buyers by stage",
  byStageTotal: (total: number) => `${total} in total`,
  openList: "Open the list",
  needsAttention: "Needs attention",
  nothingNeedsAttention: "Nothing needs attention right now.",
  overdueTitle: "Overdue next actions",
  todayTitle: "Inspections today",
  unassignedTitle: "Unassigned buyers",
  overdueInstalmentsTitle: "Overdue instalments",
  overdueInstalmentLine: (amount: string, days: string) => `${amount} · ${days}`,
  seeCollections: "Collections",
  seePerformance: "See performance",
  seeMyFigures: "See my figures",
  collections: "Collected this month",
  collectionsPending: (amount: string) => `${amount} waiting to be verified`,
  collectionsNonePending: "Nothing waiting to be verified",
  more: (count: number) => `and ${count} more`,
  seeAllInspections: "All inspections",
  seeAllBuyers: "All buyers",
  noNextAction: "No next action",
  recentBuyers: "Recent buyers",
  recentBuyersLabel: "Recent buyers",
  emptyTitle: "Your dashboard fills in as buyers arrive",
  emptyOwner: "Add your first buyer, or set up an estate and a campaign so enquiries come to you.",
  emptyRep: "No buyers are assigned to you yet. Add a buyer you're talking to, or ask your Owner/Admin to assign some.",
  ownerSteps: [
    { title: "Add a buyer", description: "Name, phone number and where they came from.", href: ROUTES.BUYER_NEW },
    { title: "Add an estate", description: "Units, prices and payment plans.", href: ROUTES.ESTATES },
    { title: "Invite your sales team", description: "Each rep gets their own sign-in.", href: ROUTES.SETTINGS_TEAM },
  ],
  repSteps: [{ title: "Add a buyer", description: "Name, phone number and where they came from.", href: ROUTES.BUYER_NEW }],
  noAccess: "You do not have access to this.",
};
