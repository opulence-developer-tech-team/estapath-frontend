import { EditorState, PropertyInfoContent, PropertyInfoSection } from "@/types/propertyInfo";
import { fromMinorUnits, toMinorUnits } from "@/utils/money";

export const SECTIONS: PropertyInfoSection[] = [
  "prices",
  "paymentPlans",
  "titleDocuments",
  "infrastructure",
  "inspection",
  "approvedOffers",
  "faqs",
  "locationDescription",
];

// The same value always gives the same text (keys sorted, empty values
// left out), so two versions can be compared section by section.
const canonical = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => {
          const item = (value as Record<string, unknown>)[key];
          return item != null && item !== "";
        })
        .map((key) => [key, canonical((value as Record<string, unknown>)[key])])
    );
  }
  return value;
};

const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));

// The sections a draft changes compared with the version it started from.
export const changedSections = (draft: PropertyInfoContent, basedOn: PropertyInfoContent) =>
  SECTIONS.filter((section) => !same(draft[section], basedOn[section]));

export const isEmptyContent = (content: PropertyInfoContent) =>
  SECTIONS.every((section) => {
    const value = content[section];
    if (section === "inspection") return !content.inspection.days.length && !content.inspection.times && !content.inspection.meetingPoint;
    return Array.isArray(value) ? value.length === 0 : !value;
  });

// Stored content → the editor's rows (amounts and dates as text).
export const toEditor = (content: PropertyInfoContent): EditorState => ({
  prices: content.prices.map((line) => ({
    unitType: line.unitType,
    sizeLabel: line.sizeLabel ?? "",
    price: fromMinorUnits(line.priceMinor, line.currency),
    note: line.note ?? "",
  })),
  paymentPlans: content.paymentPlans.map((line) => ({ paymentPlanId: line.paymentPlanId, summary: line.summary })),
  titleDocuments: content.titleDocuments.map((line) => ({ type: line.type, status: line.status, note: line.note ?? "" })),
  infrastructure: content.infrastructure.map((line) => ({ item: line.item, status: line.status, note: line.note ?? "" })),
  inspection: {
    days: content.inspection.days,
    times: content.inspection.times ?? "",
    meetingPoint: content.inspection.meetingPoint ?? "",
    videoAvailable: content.inspection.videoAvailable,
  },
  approvedOffers: content.approvedOffers.map((line) => ({
    code: line.code ?? "",
    description: line.description,
    validUntil: line.validUntil ? line.validUntil.slice(0, 10) : "",
  })),
  faqs: content.faqs.map((line) => ({ question: line.question, answer: line.answer })),
  locationDescription: content.locationDescription ?? "",
});

// The editor's rows → the body the API takes, or the number of the first
// price that isn't an amount.
export const fromEditor = (state: EditorState, currency: string): { content: object } | { badPriceRow: number } => {
  const prices = [];
  for (const [index, row] of state.prices.entries()) {
    const priceMinor = toMinorUnits(row.price, currency);
    if (priceMinor === null || priceMinor < 1) return { badPriceRow: index + 1 };
    prices.push({ unitType: row.unitType, sizeLabel: row.sizeLabel.trim(), priceMinor, note: row.note.trim() });
  }
  return {
    content: {
      prices,
      paymentPlans: state.paymentPlans.map((line) => ({ paymentPlanId: line.paymentPlanId, summary: line.summary.trim() })),
      titleDocuments: state.titleDocuments.map((line) => ({ type: line.type, status: line.status, note: line.note.trim() })),
      infrastructure: state.infrastructure.map((line) => ({ item: line.item.trim(), status: line.status, note: line.note.trim() })),
      inspection: {
        days: state.inspection.days,
        times: state.inspection.times.trim(),
        meetingPoint: state.inspection.meetingPoint.trim(),
        videoAvailable: state.inspection.videoAvailable,
      },
      approvedOffers: state.approvedOffers.map((line) => ({
        code: line.code.trim(),
        description: line.description.trim(),
        validUntil: line.validUntil || null,
      })),
      faqs: state.faqs.map((line) => ({ question: line.question.trim(), answer: line.answer.trim() })),
      locationDescription: state.locationDescription.trim(),
    },
  };
};
