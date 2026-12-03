import { ROUTES } from "@/constants/auth";
import { NavItem } from "@/types/shared";

export const platformContent = {
  loginTitle: "Estapath platform",
  loginDescription: "Staff sign-in.",
  email: "Email",
  password: "Password",
  signIn: "Sign in",
  loading: "Loading…",
  organizationsTitle: "Organisations",
  organizationsDescription: "Every developer on Estapath.",
  createTitle: "Create an organisation",
  createDescription: "For a developer you're onboarding. Their owner gets an email to set a password.",
  name: "Company name",
  country: "Country",
  ownerEmail: "Owner's email",
  ownerFirstName: "Owner's first name (optional)",
  create: "Create and invite owner",
  created: "Organisation created and owner invited.",
  users: (count: number) => `${count} ${count === 1 ? "user" : "users"}`,
  suspend: "Suspend",
  reactivate: "Reactivate",
  suspendReason: "Why is this organisation being suspended?",
  suspended: "Suspended",
  active: "Active",
  empty: "No organisations yet.",
  search: "Search by company name",
  searchSubmit: "Search",
  noMatches: (search: string) => `No organisations match "${search}".`,
  pageOf: (page: number, pages: number, total: number) => `Page ${page} of ${pages} · ${total} organisations`,
  previous: "Previous",
  next: "Next",
  healthTitle: "System health",
  healthDescription: "Database and queue status.",
  database: "Database",
  redis: "Redis",
  uptime: (seconds: number) => `Up for ${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`,
};

export const PLATFORM_NAV: NavItem[] = [
  { href: ROUTES.PLATFORM_HOME, label: "Organisations" },
  { href: ROUTES.PLATFORM_HEALTH, label: "Health" },
];
