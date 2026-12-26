import { describe, expect, it } from "vitest";
import { BUYERS_IMPORTED_NO_REP, buyersOfRep } from "@/constants/buyer";
import { repFrom, todayListPath, todayPage } from "@/constants/today";
import { todayContent } from "@/resources/today";
import { buyerFilters, firstPageParams } from "@/utils/buyerFilters";
import { dayPart, formatLongDay, timeInZone } from "@/utils/format";
import { DailyReason, DayPart } from "@/utils/enum";

const REP = "65a000000000000000000001";
const filtersOf = (address: string) => {
  const query = new URL(address, "https://app.example").searchParams;
  return buyerFilters((key) => query.get(key));
};

describe("whose list", () => {
  it("takes only an id from the address", () => {
    expect(repFrom(REP)).toBe(REP);
    for (const value of [null, undefined, "", "me", `${REP}&after=x`, REP.slice(1)]) expect(repFrom(value)).toBeUndefined();
  });

  it("asks the API for the same list the page shows", () => {
    expect(todayListPath()).toBe("/daily-list");
    expect(todayListPath(REP)).toBe(`/daily-list?repId=${REP}`);
    expect(todayPage(REP)).toBe(`/today?rep=${REP}`);
  });
});

describe("the count sentence", () => {
  it("names each reason, most urgent first, and leaves out the ones with none", () => {
    expect(todayContent.counts({ [DailyReason.FollowUpToday]: 2, [DailyReason.NewBuyer]: 1, [DailyReason.InspectionToday]: 0 })).toBe("1 new buyer and 2 follow-ups today");
  });
});

describe("the Owner's lines open the buyers they count", () => {
  it("filters on imported buyers with no rep", () => {
    expect(firstPageParams(filtersOf(BUYERS_IMPORTED_NO_REP))).toMatchObject({ unassigned: true, imported: true });
  });

  it("filters on one person's buyers, never together with no rep (the API refuses both)", () => {
    expect(firstPageParams(filtersOf(buyersOfRep(REP)))).toMatchObject({ assignedUserId: REP });
    expect(firstPageParams(filtersOf(`${buyersOfRep(REP)}&noRep=1`))).not.toHaveProperty("unassigned");
  });

  it("adds nothing to a plain list", () => {
    expect(filtersOf("/buyers").who).toBeUndefined();
  });
});

describe("days and times", () => {
  it("writes the day of a calendar date whatever this computer's time zone", () => {
    expect(formatLongDay("2027-01-11", "en-GB").replace(",", "")).toBe("Monday 11 January");
  });

  it("gives the time where the buyer is", () => {
    expect(timeInZone(new Date("2027-01-11T11:10:00Z"), "America/New_York")).toMatch(/^6:10\sam$/);
  });

  it("greets by the hour", () => {
    expect([dayPart(8), dayPart(13), dayPart(20)]).toEqual([DayPart.Morning, DayPart.Afternoon, DayPart.Evening]);
  });
});
