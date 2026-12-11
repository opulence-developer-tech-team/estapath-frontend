import { describe, expect, it } from "vitest";
import { emptyHouse, HouseProblem } from "@/utils/house";
import { PropertyInfoContent } from "@/types/propertyInfo";
import { changedSections, fromEditor, isEmptyContent, toEditor } from "@/utils/propertyInfo";
import { FeeTiming, HouseType, PhotoKind, InfrastructureStatus, TitleDocumentStatus, UnitType, Weekday } from "@/utils/enum";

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

// The market's required questions (two of Nigeria's, for the test).
const MARKET = {
  currency: "NGN",
  buyerQuestions: [
    { key: "title", question: "What title does the estate have?" },
    { key: "survey", question: "Will I get a survey plan?" },
  ],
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
    const result = fromEditor(toEditor(BASE), MARKET);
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
        included: [],
        extraFees: [],
        noExtraFees: false,
        photos: [],
        videos: [],
      },
    });
  });

  it("keeps photo order and trimmed captions, trims videos, and refuses a link that isn't an allowed video", () => {
    const state = toEditor(BASE);
    state.photos = [{ photoId: "p2", caption: " Gate ", kind: PhotoKind.Site }, { photoId: "p1", caption: "", kind: PhotoKind.EstateMap }];
    state.videos = [{ url: " https://youtu.be/abc ", title: " Tour " }];
    const result = fromEditor(state, MARKET) as { content: { photos: unknown[]; videos: unknown[] } };
    expect(result.content.photos).toEqual([{ photoId: "p2", caption: "Gate", kind: "site" }, { photoId: "p1", caption: "", kind: "estate_map" }]);
    expect(result.content.videos).toEqual([{ url: "https://youtu.be/abc", title: "Tour" }]);
    state.videos.push({ url: "https://vimeo.com/1", title: "Other" });
    expect(fromEditor(state, MARKET)).toEqual({ badVideoRow: 2 });
  });

  it("keeps the market's required questions first with their keys, leaving unanswered ones out", () => {
    const state = toEditor({ ...BASE, faqs: [{ key: "title", question: "Old wording?", answer: "C of O" }, ...BASE.faqs] });
    expect(state.requiredAnswers).toEqual({ title: "C of O" });
    expect(state.faqs).toEqual([{ question: "Dry?", answer: "Yes" }]);
    state.requiredAnswers.survey = "  ";
    const result = fromEditor(state, MARKET) as { content: { faqs: unknown[] } };
    expect(result.content.faqs).toEqual([
      { key: "title", question: "What title does the estate have?", answer: "C of O" },
      { question: "Dry?", answer: "Yes" },
    ]);
  });

  it("converts extra fees, drops blank included items, and refuses fees with \"No extra fees\"", () => {
    const state = toEditor(BASE);
    state.included = [{ item: " Survey plan " }, { item: "  " }];
    state.extraFees = [{ name: "Levy", amount: "250000", whenPaid: FeeTiming.BeforeBuilding, note: "" }];
    const result = fromEditor(state, MARKET) as { content: { included: string[]; extraFees: unknown[] } };
    expect(result.content.included).toEqual(["Survey plan"]);
    expect(result.content.extraFees).toEqual([{ name: "Levy", amountMinor: 25_000_000, whenPaid: "before_building", note: "" }]);
    state.extraFees.push({ name: "Legal", amount: "lots", whenPaid: FeeTiming.Other, note: "" });
    expect(fromEditor(state, MARKET)).toEqual({ badFeeRow: 2 });
    state.extraFees.pop();
    state.noExtraFees = true;
    expect(fromEditor(state, MARKET)).toEqual({ feesAndNone: true });
  });

  it("compares the fees and the \"No extra fees\" tick as one section", () => {
    expect(changedSections({ ...BASE, noExtraFees: true }, BASE)).toEqual(["extraFees"]);
    expect(isEmptyContent({ prices: [], paymentPlans: [], titleDocuments: [], infrastructure: [], inspection: { days: [], videoAvailable: false }, approvedOffers: [], faqs: [], noExtraFees: true })).toBe(false);
  });

  it("names the first price that isn't an amount", () => {
    const state = toEditor(BASE);
    state.prices.push({ unitType: UnitType.House, sizeLabel: "", house: emptyHouse(), price: "a lot", note: "" });
    expect(fromEditor(state, MARKET)).toEqual({ badPriceRow: 2 });
  });

  it("sends a house price's details, keeps them through the editor, and names a row with bad ones", () => {
    const house = { bedrooms: 4, bathrooms: 5, houseType: HouseType.Terrace, offPlan: true, expectedCompletion: "2027-06-30" };
    const state = toEditor({ ...BASE, prices: [{ unitType: UnitType.House, sizeLabel: "4-bed", house, priceMinor: 100, currency: "NGN" }] });
    const result = fromEditor(state, MARKET) as { content: { prices: unknown[] } };
    expect(result.content.prices[0]).toMatchObject({ house });

    state.prices[0].house.bedrooms = "four";
    expect(fromEditor(state, MARKET)).toEqual({ badHouseRow: 1, problem: HouseProblem.BadNumber });
    // A plot line sends none, whatever was typed before its type changed.
    state.prices[0].unitType = UnitType.Plot;
    expect((fromEditor(state, MARKET) as { content: { prices: object[] } }).content.prices[0]).not.toHaveProperty("house");
  });

  it("knows an empty draft", () => {
    expect(isEmptyContent(BASE)).toBe(false);
    expect(
      isEmptyContent({ prices: [], paymentPlans: [], titleDocuments: [], infrastructure: [], inspection: { days: [], videoAvailable: false }, approvedOffers: [], faqs: [] })
    ).toBe(true);
  });
});
