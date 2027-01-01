import { ROUTES } from "@/constants/auth";
import { CHECKLIST_PAGE } from "@/constants/setup";
import { TOUR_PAGE } from "@/constants/today";
import { NavItem } from "@/types/shared";
import { IconName } from "@/utils/enum";

// The menu's words, on every page; the home page's are in dashboard.ts.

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

// For an Owner who hid the checklist while the company is still setting up
// (doc 19 §B).
export const SETUP_CHECKLIST_NAV: NavItem = { href: CHECKLIST_PAGE, label: "Setup checklist", icon: IconName.Settings };

// The tour again, for a sales rep (doc 19 §C).
export const SHOW_AROUND_NAV: NavItem = { href: TOUR_PAGE, label: "Show me around", icon: IconName.Support };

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
