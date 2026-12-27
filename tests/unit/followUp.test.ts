import { describe, expect, it } from "vitest";
import { isOverdueFollowUp } from "@/utils/followUp";

// Phase 7 Stage 1 (1D.2): the buyers list means the same by "overdue" as the
// dashboard and Today do (the backend's tests/api/overdueFollowUps.test.ts,
// at the same moments): its day, in the organisation's zone, is before today.
describe("an overdue follow-up", () => {
  const due = "2027-01-12T08:00:00.000Z"; // 9:00 am in Lagos
  const at = (moment: string, zone = "Africa/Lagos") => isOverdueFollowUp(due, zone, new Date(moment).getTime());

  it.each([
    ["two hours after its time, the same day", "2027-01-12T11:00:00+01:00", false],
    ["one minute before midnight", "2027-01-12T23:59:00+01:00", false],
    ["at midnight, a new day", "2027-01-13T00:00:00+01:00", true],
    ["one minute after midnight", "2027-01-13T00:01:00+01:00", true],
    ["the day before", "2027-01-11T23:59:00+01:00", false],
  ])("%s", (_, moment, expected) => expect(at(moment)).toBe(expected));

  it("by the organisation's day, not the phone's", () => {
    expect(at("2027-01-13T00:30:00+01:00", "Africa/Lagos")).toBe(true);
    expect(at("2027-01-13T00:30:00+01:00", "Europe/London")).toBe(false);
  });
  it("nothing planned is not overdue", () => expect(isOverdueFollowUp(undefined, "Africa/Lagos", Date.now())).toBe(false));
});
