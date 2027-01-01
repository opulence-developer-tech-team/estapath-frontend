import { describe, expect, it } from "vitest";
import { ROUTES } from "@/constants/auth";
import { homeFor, navigationFor, PRIMARY_DESTINATIONS } from "@/utils/navigation";
import { Permission, Role } from "@/utils/enum";

const labels = (items: { label: string }[]) => items.map((item) => item.label);
const moreLabels = (nav: ReturnType<typeof navigationFor>) => nav.more.flatMap((section) => labels(section.items));

describe("navigationFor (UI-M)", () => {
  it("gives an Owner/Admin Home, Buyers, Payments, Collections, and the rest under More", () => {
    const nav = navigationFor({ role: Role.OwnerAdmin, permissions: [] });
    expect(labels(nav.primary)).toEqual(["Home", "Buyers", "Payments", "Collections"]);
    expect(moreLabels(nav)).toEqual(["Today's list", "Performance", "Inspections", "Estates", "Campaigns", "Import records", "Team", "Company", "Activity log", "AI usage", "Removed buyers", "Support access", "Security"]);
  });

  it("gives a sales rep Inspections in the bar", () => {
    const nav = navigationFor({ role: Role.SalesRep, permissions: [] });
    expect(labels(nav.primary)).toEqual(["Today", "Buyers", "Inspections", "Collections"]);
    expect(moreLabels(nav)).toEqual(["My figures", "Dashboard", "Estates", "Show me around", "Security"]);
  });

  it("gives a sales rep who may record payments Payments instead of Inspections", () => {
    const nav = navigationFor({ role: Role.SalesRep, permissions: [Permission.RecordPayments] });
    expect(labels(nav.primary)).toEqual(["Today", "Buyers", "Payments", "Collections"]);
    expect(moreLabels(nav)).toEqual(["Inspections", "My figures", "Dashboard", "Estates", "Show me around", "Security"]);
  });

  it("keeps Payments under More for a rep who only verifies", () => {
    const nav = navigationFor({ role: Role.SalesRep, permissions: [Permission.VerifyPayments] });
    expect(labels(nav.primary)).toEqual(["Today", "Buyers", "Inspections", "Collections"]);
    expect(moreLabels(nav)).toEqual(["Payments", "My figures", "Dashboard", "Estates", "Show me around", "Security"]);
  });

  it.each([
    ["Owner/Admin", { role: Role.OwnerAdmin, permissions: [] }],
    ["rep", { role: Role.SalesRep, permissions: [] }],
    ["rep who records", { role: Role.SalesRep, permissions: [Permission.RecordPayments] }],
    ["rep who verifies", { role: Role.SalesRep, permissions: [Permission.VerifyPayments] }],
  ])("for a %s: at most five destinations, and every page is in the bar or under More, once", (_, user) => {
    const nav = navigationFor(user);
    expect(nav.primary.length + 1).toBeLessThanOrEqual(5);
    expect(nav.primary).toHaveLength(PRIMARY_DESTINATIONS);
    const reachable = [...labels(nav.primary), ...moreLabels(nav)];
    expect([...reachable].sort()).toEqual(labels(nav.all).sort());
  });
});

// Phase 6: a rep's home is Today.
describe("homeFor", () => {
  it("opens Today for a sales rep and the dashboard for everyone else", () => {
    expect(homeFor({ role: Role.SalesRep })).toBe(ROUTES.TODAY);
    expect(homeFor({ role: Role.OwnerAdmin })).toBe(ROUTES.DASHBOARD);
    expect(homeFor(null)).toBe(ROUTES.DASHBOARD);
  });
});
