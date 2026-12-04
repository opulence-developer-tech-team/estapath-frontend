import { describe, expect, it } from "vitest";
import { PropertyInfoContent } from "@/types/propertyInfo";
import { changedSections, fromEditor, isEmptyContent, toEditor } from "@/utils/propertyInfo";
import { InfrastructureStatus, TitleDocumentStatus, UnitType, Weekday } from "@/utils/enum";

const BASE: PropertyInfoContent = {
  prices: [{ unitType: UnitType.Plot, sizeLabel: "500 sqm", priceMinor: 1_500_000_000, currency: "NGN", note: "" }],
  paymentPlans: [],
  titleDocuments: [{ type: "c_of_o", status: TitleDocumentStatus.Obtained }],
  infrastructure: [{ item: "Fence", status: InfrastructureStatus.Done }],
  inspection: { days: [Weekday.Saturday], times: "10am", videoAvailable: false },
  approvedOffers: [{ description: "10% off", validUntil: "2026-12-31T00:00:00.000Z" }],
  faqs: [{ question: "Dry?", answer: "Yes" }],
  locationDescription: "Near the road",
};

describe("property information helpers", () => {
  it("a draft copied from a version has no changes; edits are found by section", () => {
    expect(changedSections(structuredClone(BASE), BASE)).toEqual([]);
    const draft = structuredClone(BASE);
    draft.prices[0].priceMinor = 1_600_000_000;
    draft.faqs.push({ question: "Title?", answer: "C of O" });
    expect(changedSections(draft, BASE)).toEqual(["prices", "faqs"]);
  });

  it("empty strings and missing fields count as the same", () => {
    const draft = structuredClone(BASE);
    draft.titleDocuments[0].note = "";
    expect(changedSections(draft, BASE)).toEqual([]);
  });

  it("goes to the editor and back without losing anything", () => {
    const result = fromEditor(toEditor(BASE), "NGN");
    expect(result).toEqual({
      content: {
        prices: [{ unitType: "plot", sizeLabel: "500 sqm", priceMinor: 1_500_000_000, note: "" }],
        paymentPlans: [],
        titleDocuments: [{ type: "c_of_o", status: "obtained", note: "" }],
        infrastructure: [{ item: "Fence", status: "done", note: "" }],
        inspection: { days: ["saturday"], times: "10am", meetingPoint: "", videoAvailable: false },
        approvedOffers: [{ code: "", description: "10% off", validUntil: "2026-12-31" }],
        faqs: [{ question: "Dry?", answer: "Yes" }],
        locationDescription: "Near the road",
      },
    });
  });

  it("names the first price that isn't an amount", () => {
    const state = toEditor(BASE);
    state.prices.push({ unitType: UnitType.House, sizeLabel: "", price: "a lot", note: "" });
    expect(fromEditor(state, "NGN")).toEqual({ badPriceRow: 2 });
  });

  it("knows an empty draft", () => {
    expect(isEmptyContent(BASE)).toBe(false);
    expect(
      isEmptyContent({ prices: [], paymentPlans: [], titleDocuments: [], infrastructure: [], inspection: { days: [], videoAvailable: false }, approvedOffers: [], faqs: [] })
    ).toBe(true);
  });
});
