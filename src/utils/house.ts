import { HouseDetails, HouseDraft } from "@/types/unit";
import { FINISHING_LABELS, HOUSE_TYPE_LABELS } from "@/resources/units";
import { UnitType } from "@/utils/enum";
import { formatCalendarDate } from "@/utils/format";

// House details (11 December) are for houses, apartments and "other"; never plots.
export const hasHouseDetails = (type: UnitType) => type !== UnitType.Plot;

export const emptyHouse = (): HouseDraft => ({ bedrooms: "", bathrooms: "", houseType: "", floor: "", finishing: "", offPlan: false, expectedCompletion: "" });

export const houseToDraft = (house?: HouseDetails): HouseDraft => ({
  bedrooms: house?.bedrooms?.toString() ?? "",
  bathrooms: house?.bathrooms?.toString() ?? "",
  houseType: house?.houseType ?? "",
  floor: house?.floor?.toString() ?? "",
  finishing: house?.finishing ?? "",
  offPlan: Boolean(house?.offPlan),
  expectedCompletion: house?.expectedCompletion ?? "",
});

const whole = (text: string) => (text.trim() === "" ? undefined : /^-?\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

export enum HouseProblem {
  BadNumber = "bad_number",
  NeedsCompletion = "needs_completion",
}

// The typed fields → what the API takes for this unit type (nothing for a
// plot; no floor except on apartments; no house type on apartments).
export const houseFromDraft = (type: UnitType, draft: HouseDraft): { house?: HouseDetails } | { problem: HouseProblem } => {
  if (!hasHouseDetails(type)) return {};
  const bedrooms = whole(draft.bedrooms);
  const bathrooms = whole(draft.bathrooms);
  const floor = type === UnitType.Apartment ? whole(draft.floor) : undefined;
  if ([bedrooms, bathrooms, floor].some((value) => Number.isNaN(value))) return { problem: HouseProblem.BadNumber };
  if (draft.offPlan && !draft.expectedCompletion) return { problem: HouseProblem.NeedsCompletion };
  const house: HouseDetails = {
    ...(bedrooms !== undefined && { bedrooms }),
    ...(bathrooms !== undefined && { bathrooms }),
    ...(type !== UnitType.Apartment && draft.houseType && { houseType: draft.houseType }),
    ...(floor !== undefined && { floor }),
    ...(draft.finishing && { finishing: draft.finishing }),
    ...(draft.offPlan && { offPlan: true, expectedCompletion: draft.expectedCompletion }),
  };
  return Object.keys(house).length ? { house } : {};
};

// "4 bed · 5 bath · Terrace · Fully finished · Off-plan, ready 30 Jun 2027".
export const houseSummary = (house: HouseDetails | undefined, locale: string) => {
  if (!house) return "";
  return [
    house.bedrooms !== undefined && `${house.bedrooms} bed`,
    house.bathrooms !== undefined && `${house.bathrooms} bath`,
    house.houseType && HOUSE_TYPE_LABELS[house.houseType],
    house.floor !== undefined && (house.floor === 0 ? "Ground floor" : `Floor ${house.floor}`),
    house.finishing && FINISHING_LABELS[house.finishing],
    house.offPlan && house.expectedCompletion && `Off-plan, ready ${formatCalendarDate(house.expectedCompletion, locale)}`,
  ]
    .filter(Boolean)
    .join(" · ");
};
