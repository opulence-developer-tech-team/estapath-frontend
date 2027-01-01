import { describe, expect, it } from "vitest";
import { TOUR_WORDS } from "@/resources/tour";
import { Permission, Role, TourCard } from "@/utils/enum";
import { navigationFor } from "@/utils/navigation";
import { tourCards } from "@/utils/tour";

// Doc 19 §C.
describe("a sales rep's tour", () => {
  it("shows the payment card only to a rep who may record payments", () => {
    expect(tourCards([Permission.RecordPayments])).toEqual([TourCard.Today, TourCard.Buyer, TourCard.Payment, TourCard.Gate]);
    expect(tourCards([])).toEqual([TourCard.Today, TourCard.Buyer, TourCard.Gate]);
    expect(tourCards([Permission.VerifyPayments])).not.toContain(TourCard.Payment);
  });

  it("never mentions setting up a company", () => {
    expect(JSON.stringify(TOUR_WORDS)).not.toMatch(/set ?up|estate|plan/i);
  });

  it("can be seen again from the menu, by sales reps only", () => {
    const offered = (role: Role) => navigationFor({ role, permissions: [] }).all.some(({ label }) => label === "Show me around");
    expect([offered(Role.SalesRep), offered(Role.OwnerAdmin)]).toEqual([true, false]);
  });
});
