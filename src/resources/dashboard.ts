import { ROUTES } from "@/constants/auth";
import { NavItem } from "@/types/shared";

export const dashboardContent = {
  greeting: (firstName: string) => `Welcome, ${firstName}`,
  ownerIntro: "Here's what to set up first. Estates, buyers and payments arrive in the next phases.",
  repIntro: "Your buyers and follow-ups will appear here once your company adds its estates.",
  ownerSteps: [
    { title: "Invite your sales team", description: "Each rep gets their own sign-in.", href: ROUTES.SETTINGS_TEAM },
    { title: "Check your company details", description: "Name, currency and time zone.", href: ROUTES.SETTINGS_ORGANIZATION },
  ],
  repSteps: [{ title: "Secure your account", description: "Sign out of other devices if you need to.", href: ROUTES.SETTINGS_SECURITY }],
  nextSteps: "Get set up",
  comingTitle: "Coming next",
  comingText: "Estates and units, then buyers, payment plans and reminders. Each arrives on this page as it's built.",
  loadingAccount: "Loading your account…",
  noAccess: "You do not have access to this.",
};

export const OWNER_NAV: NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Home" },
  { href: ROUTES.BUYERS, label: "Buyers" },
  { href: ROUTES.INSPECTIONS, label: "Inspections" },
  { href: ROUTES.ESTATES, label: "Estates" },
  { href: ROUTES.CAMPAIGNS, label: "Campaigns" },
  { href: ROUTES.SETTINGS_TEAM, label: "Team" },
  { href: ROUTES.SETTINGS_ORGANIZATION, label: "Company" },
  { href: ROUTES.SETTINGS_ACTIVITY, label: "Activity log" },
  { href: ROUTES.SETTINGS_SUPPORT, label: "Support access" },
  { href: ROUTES.SETTINGS_SECURITY, label: "Security" },
];

export const REP_NAV: NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Home" },
  { href: ROUTES.BUYERS, label: "Buyers" },
  { href: ROUTES.INSPECTIONS, label: "Inspections" },
  { href: ROUTES.ESTATES, label: "Estates" },
  { href: ROUTES.SETTINGS_SECURITY, label: "Security" },
];
