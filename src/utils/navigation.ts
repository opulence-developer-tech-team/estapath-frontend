import { ROUTES } from "@/constants/auth";
import { OWNER_NAV, REP_NAV, REP_PAYMENTS_NAV, SETUP_CHECKLIST_NAV, SHOW_AROUND_NAV, navigationContent } from "@/resources/navigation";
import { AppNavigation, NavItem } from "@/types/shared";
import { PublicUser, SignedInAccount } from "@/types/user";
import { Permission, Role } from "@/utils/enum";

// The phone's navigation bar holds at most five destinations (Material 3):
// four pages and More.
export const PRIMARY_DESTINATIONS = 4;

// Where a person lands after signing in, and what the logo opens.
export const homeFor = (user: Pick<PublicUser, "role"> | null | undefined) => (user?.role === Role.SalesRep ? ROUTES.TODAY : ROUTES.DASHBOARD);

// The menu marks the page that is open, on a phone and on a desktop alike.
// Setting up is the start of Home (doc 19, correction 11).
export const isActive = (pathname: string, item: NavItem) =>
  pathname === item.href || (pathname === ROUTES.SETUP && item.href === ROUTES.DASHBOARD) || (!item.exact && pathname.startsWith(`${item.href}/`));

// After signing up, or accepting an invitation: an Owner of a new company
// goes on setting it up (doc 19 §A6). Signing in later goes home.
export const firstPageFor = ({ user, organization }: SignedInAccount) => (user.role === Role.OwnerAdmin && organization.settingUp ? ROUTES.SETUP : homeFor(user));

const byHref = (items: NavItem[], href: string) => items.find((item) => item.href === href);
const pick = (items: NavItem[], hrefs: string[]) => hrefs.map((href) => byHref(items, href)).filter((item): item is NavItem => Boolean(item));
const SETTINGS: string[] = [ROUTES.SETTINGS_TEAM, ROUTES.SETTINGS_ORGANIZATION, ROUTES.SETTINGS_ACTIVITY, ROUTES.SETTINGS_AI_USAGE, ROUTES.SETTINGS_REMOVED_BUYERS, ROUTES.SETTINGS_SUPPORT, ROUTES.SETTINGS_SECURITY];

// UI-M: who sees what where. The desktop sidebar keeps the full menu; phones
// and tablets get the role's four most-used pages and More for the rest.
// - Owner/Admin: Home, Buyers, Payments, Collections.
// - Sales rep: Today (their home, Phase 6), Buyers, Inspections, Collections; a rep who may record
//   payments has Payments instead of Inspections (Inspections moves to More).
// Nothing is lost: every page of the full menu is in the bar or in More.
// `settingUp`: an Owner who hid the checklist finds it after Home, or in More.
export const navigationFor = (user: Pick<PublicUser, "role" | "permissions"> & Partial<Pick<PublicUser, "checklistHidden">>, settingUp = false): AppNavigation => {
  if (user.role === Role.OwnerAdmin) {
    const checklist = settingUp && user.checklistHidden ? [SETUP_CHECKLIST_NAV] : [];
    const primary = pick(OWNER_NAV, [ROUTES.DASHBOARD, ROUTES.BUYERS, ROUTES.PAYMENTS, ROUTES.COLLECTIONS]);
    return {
      all: [OWNER_NAV[0], ...checklist, ...OWNER_NAV.slice(1)],
      primary,
      more: [
        { items: checklist.concat(pick(OWNER_NAV, [ROUTES.TODAY, ROUTES.PERFORMANCE, ROUTES.INSPECTIONS, ROUTES.ESTATES, ROUTES.CAMPAIGNS, ROUTES.IMPORTS])) },
        { title: navigationContent.settings, items: pick(OWNER_NAV, SETTINGS) },
      ],
    };
  }

  const records = user.permissions.includes(Permission.RecordPayments);
  const verifies = user.permissions.includes(Permission.VerifyPayments);
  const all = records || verifies ? [REP_NAV[0], REP_NAV[1], REP_PAYMENTS_NAV, ...REP_NAV.slice(2)] : REP_NAV;
  const primary = pick(all, [ROUTES.TODAY, ROUTES.BUYERS, records ? ROUTES.PAYMENTS : ROUTES.INSPECTIONS, ROUTES.COLLECTIONS]);
  const rest = all.filter((item) => !primary.includes(item) && !SETTINGS.includes(item.href));
  return {
    all: [...all, SHOW_AROUND_NAV],
    primary,
    more: [{ items: [...rest, SHOW_AROUND_NAV] }, { title: navigationContent.settings, items: pick(all, SETTINGS) }],
  };
};
