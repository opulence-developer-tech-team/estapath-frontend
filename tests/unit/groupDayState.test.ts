import { describe, expect, it } from "vitest";
import { dayState } from "@/utils/groupDay";
import { BadgeTone } from "@/utils/enum";
import { InspectionDayStatus } from "@/utils/paperEnum";

// A day's badge: calm on the day itself, red only once the date has passed
// and nobody has closed it.
const day = { startsAt: "2027-01-05T09:00:00.000Z", timezone: "Africa/Lagos", status: InspectionDayStatus.Open, stillToClose: true };
const at = (value: string) => new Date(value);

describe("a group day's badge", () => {
  it("says Today on the day itself, before and after it starts", () => {
    expect(dayState(day, at("2027-01-05T12:00:00Z"))).toMatchObject({ label: "Today", tone: BadgeTone.Pending, isOverdue: false });
    expect(dayState({ ...day, stillToClose: false }, at("2027-01-05T06:00:00Z"))).toMatchObject({ label: "Today", isOverdue: false });
  });
  it("goes by the date at the estate, not in UTC", () => {
    expect(dayState(day, at("2027-01-05T22:59:00Z")).label).toBe("Today");
    // 23:00 UTC is midnight in Lagos.
    expect(dayState(day, at("2027-01-05T23:00:00Z"))).toMatchObject({ label: "Still to close", tone: BadgeTone.Overdue, isOverdue: true });
  });
  it("leaves the other days as they were", () => {
    expect(dayState({ ...day, stillToClose: false }, at("2027-01-03T12:00:00Z")).label).toBe("Open");
    const now = at("2027-01-05T12:00:00Z");
    expect(dayState({ ...day, status: InspectionDayStatus.Closed, stillToClose: false }, now)).toMatchObject({ label: "Closed", isOverdue: false });
    expect(dayState({ ...day, status: InspectionDayStatus.Cancelled, stillToClose: false }, now).label).toBe("Cancelled");
  });
});
