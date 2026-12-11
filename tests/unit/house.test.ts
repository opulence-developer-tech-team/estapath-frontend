import { describe, expect, it } from "vitest";
import { emptyHouse, houseFromDraft, HouseProblem, houseSummary, houseToDraft } from "@/utils/house";
import { FinishingLevel, HouseType, UnitType } from "@/utils/enum";

// House details (11 December): what the form sends for each unit type.
describe("house details", () => {
  const typed = { ...emptyHouse(), bedrooms: "3", bathrooms: " 4 ", houseType: HouseType.Duplex as const, floor: "2", finishing: FinishingLevel.Carcass as const };

  it("sends nothing for a plot", () => {
    expect(houseFromDraft(UnitType.Plot, typed)).toEqual({});
  });

  it("a house gets a house type and no floor; an apartment a floor and no house type", () => {
    expect(houseFromDraft(UnitType.House, typed)).toEqual({ house: { bedrooms: 3, bathrooms: 4, houseType: HouseType.Duplex, finishing: FinishingLevel.Carcass } });
    expect(houseFromDraft(UnitType.Apartment, typed)).toEqual({ house: { bedrooms: 3, bathrooms: 4, floor: 2, finishing: FinishingLevel.Carcass } });
    expect(houseFromDraft(UnitType.House, emptyHouse())).toEqual({});
  });

  it("refuses rooms that aren't whole numbers and an off-plan unit without its date", () => {
    expect(houseFromDraft(UnitType.House, { ...typed, bedrooms: "2.5" })).toEqual({ problem: HouseProblem.BadNumber });
    expect(houseFromDraft(UnitType.House, { ...typed, offPlan: true })).toEqual({ problem: HouseProblem.NeedsCompletion });
    expect(houseFromDraft(UnitType.House, { ...emptyHouse(), offPlan: true, expectedCompletion: "2027-06-30" })).toEqual({ house: { offPlan: true, expectedCompletion: "2027-06-30" } });
  });

  it("reads back what it sent and sums it up on one line", () => {
    const house = { bedrooms: 0, floor: 0, finishing: FinishingLevel.FullyFinished, offPlan: true, expectedCompletion: "2027-06-30" };
    expect(houseFromDraft(UnitType.Apartment, houseToDraft(house))).toEqual({ house });
    expect(houseSummary(house, "en-NG")).toBe("0 bed · Ground floor · Fully finished · Off-plan, ready 30 Jun 2027");
    expect(houseSummary({ bedrooms: 4, bathrooms: 5, houseType: HouseType.SemiDetached }, "en-NG")).toBe("4 bed · 5 bath · Semi-detached");
    expect(houseSummary(undefined, "en-NG")).toBe("");
  });
});
