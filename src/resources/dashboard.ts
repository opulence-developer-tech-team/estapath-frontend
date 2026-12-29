import { ROUTES } from "@/constants/auth";
import { NavItem } from "@/types/shared";
import { DayPart, IconName } from "@/utils/enum";
import { joinList } from "@/utils/format";

const DAY_PART_WORDS: Record<DayPart, string> = {
  [DayPart.Morning]: "Good morning",
  [DayPart.Afternoon]: "Good afternoon",
  [DayPart.Evening]: "Good evening",
};


export const dashboardContent = {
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
  loadingAccount: "Loading your account…",
  noAccess: "You do not have access to this.",
};

// UI-M: the phone's navigation bar, the tablet's rail and the More sheet.
export const navigationContent = {
  more: "More",
  moreTitle: "More",
  settings: "Settings",
  close: "Close",
  mainLabel: "Main",
};

export const OWNER_NAV: NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Home", icon: IconName.Home },
  { href: ROUTES.TODAY, label: "Today's list", icon: IconName.Check },
  { href: ROUTES.BUYERS, label: "Buyers", icon: IconName.Buyers },
  { href: ROUTES.PAYMENTS, label: "Payments", icon: IconName.Money },
  { href: ROUTES.COLLECTIONS, label: "Collections", icon: IconName.Trend },
  { href: ROUTES.PERFORMANCE, label: "Performance", icon: IconName.Layers },
  { href: ROUTES.INSPECTIONS, label: "Inspections", icon: IconName.Calendar },
  { href: ROUTES.ESTATES, label: "Estates", icon: IconName.Estate },
  { href: ROUTES.CAMPAIGNS, label: "Campaigns", icon: IconName.Megaphone },
  { href: ROUTES.IMPORTS, label: "Import records", icon: IconName.Upload },
  { href: ROUTES.SETTINGS_TEAM, label: "Team", icon: IconName.Team },
  { href: ROUTES.SETTINGS_ORGANIZATION, label: "Company", icon: IconName.Company },
  { href: ROUTES.SETTINGS_ACTIVITY, label: "Activity log", icon: IconName.Activity },
  { href: ROUTES.SETTINGS_AI_USAGE, label: "AI usage", icon: IconName.Sparkle },
  { href: ROUTES.SETTINGS_REMOVED_BUYERS, label: "Removed buyers", icon: IconName.Buyers },
  { href: ROUTES.SETTINGS_SUPPORT, label: "Support access", icon: IconName.Support },
  { href: ROUTES.SETTINGS_SECURITY, label: "Security", icon: IconName.Shield },
];

// A sales rep who may record or verify payments also gets Payments, after Buyers.
export const REP_PAYMENTS_NAV: NavItem = { href: ROUTES.PAYMENTS, label: "Payments", icon: IconName.Money };

// A rep's home is Today (Phase 6, 15 §3); the dashboard's figures are under More.
export const REP_NAV: NavItem[] = [
  { href: ROUTES.TODAY, label: "Today", icon: IconName.Check },
  { href: ROUTES.BUYERS, label: "Buyers", icon: IconName.Buyers },
  { href: ROUTES.COLLECTIONS, label: "Collections", icon: IconName.Trend },
  { href: ROUTES.INSPECTIONS, label: "Inspections", icon: IconName.Calendar },
  { href: ROUTES.PERFORMANCE, label: "My figures", icon: IconName.Layers },
  { href: ROUTES.DASHBOARD, label: "Dashboard", icon: IconName.Home },
  { href: ROUTES.ESTATES, label: "Estates", icon: IconName.Estate },
  { href: ROUTES.SETTINGS_SECURITY, label: "Security", icon: IconName.Shield },
];
