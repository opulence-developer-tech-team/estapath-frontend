import { OrganizationMarket } from "@/types/estate";
import { houseFromDraft, HouseProblem, houseToDraft } from "@/utils/house";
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
  "included",
  "extraFees",
  "photos",
  "videos",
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

// A section's value for comparing; "No extra fees" is part of the fees.
const sectionValue = (content: PropertyInfoContent, section: PropertyInfoSection) =>
  section === "extraFees" ? { fees: content.extraFees ?? [], none: Boolean(content.noExtraFees) } : (content[section] ?? []);

// The sections a draft changes compared with the version it started from.
export const changedSections = (draft: PropertyInfoContent, basedOn: PropertyInfoContent) =>
  SECTIONS.filter((section) => !same(sectionValue(draft, section), sectionValue(basedOn, section)));

export const isEmptyContent = (content: PropertyInfoContent) =>
  SECTIONS.every((section) => {
    const value = content[section];
    if (section === "inspection") return !content.inspection.days.length && !content.inspection.times && !content.inspection.meetingPoint;
    if (section === "extraFees") return !content.extraFees?.length && !content.noExtraFees;
    return Array.isArray(value) ? value.length === 0 : !value;
  });

// Stored content → the editor's rows (amounts and dates as text).
export const toEditor = (content: PropertyInfoContent): EditorState => ({
  prices: content.prices.map((line) => ({
    unitType: line.unitType,
    sizeLabel: line.sizeLabel ?? "",
    house: houseToDraft(line.house),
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
  requiredAnswers: Object.fromEntries(content.faqs.filter((line) => line.key).map((line) => [line.key, line.answer])),
  faqs: content.faqs.filter((line) => !line.key).map((line) => ({ question: line.question, answer: line.answer })),
  locationDescription: content.locationDescription ?? "",
  included: (content.included ?? []).map((item) => ({ item })),
  extraFees: (content.extraFees ?? []).map((fee) => ({ name: fee.name, amount: fromMinorUnits(fee.amountMinor, fee.currency), whenPaid: fee.whenPaid, note: fee.note ?? "" })),
  noExtraFees: Boolean(content.noExtraFees),
  photos: (content.photos ?? []).map((photo) => ({ photoId: photo.photoId, caption: photo.caption ?? "", kind: photo.kind })),
  videos: (content.videos ?? []).map((video) => ({ url: video.url, title: video.title })),
});

export type EditorProblem = { badPriceRow: number } | { badHouseRow: number; problem: HouseProblem } | { badFeeRow: number } | { feesAndNone: true } | { badVideoRow: number };

// The video sites the API accepts, by exact host (it checks again).
const VIDEO_HOSTS = new Set([
  "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
  "instagram.com", "www.instagram.com",
  "tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com",
  "facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com", "fb.watch",
  "drive.google.com",
]);

export const isVideoLink = (value: string) => {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password && !url.port && VIDEO_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
};

// The editor's rows → the body the API takes, or the first problem: a price
// or fee that isn't an amount, or fees with "No extra fees" ticked. The
// market's required questions go first, each with its key; an unanswered
// one is left out (the AI's checklist shows it as missing).
export const fromEditor = (state: EditorState, market: Pick<OrganizationMarket, "currency" | "buyerQuestions">): { content: object } | EditorProblem => {
  const { currency } = market;
  const prices = [];
  for (const [index, row] of state.prices.entries()) {
    const priceMinor = toMinorUnits(row.price, currency);
    if (priceMinor === null || priceMinor < 1) return { badPriceRow: index + 1 };
    const details = houseFromDraft(row.unitType, row.house);
    if ("problem" in details) return { badHouseRow: index + 1, problem: details.problem };
    prices.push({ unitType: row.unitType, sizeLabel: row.sizeLabel.trim(), ...details, priceMinor, note: row.note.trim() });
  }
  const extraFees = [];
  for (const [index, row] of state.extraFees.entries()) {
    const amountMinor = toMinorUnits(row.amount, currency);
    if (amountMinor === null || amountMinor < 1) return { badFeeRow: index + 1 };
    extraFees.push({ name: row.name.trim(), amountMinor, whenPaid: row.whenPaid, note: row.note.trim() });
  }
  if (state.noExtraFees && extraFees.length) return { feesAndNone: true };
  const badVideo = state.videos.findIndex((row) => !isVideoLink(row.url));
  if (badVideo >= 0) return { badVideoRow: badVideo + 1 };
  const required = market.buyerQuestions
    .filter((question) => state.requiredAnswers[question.key]?.trim())
    .map((question) => ({ key: question.key, question: question.question, answer: state.requiredAnswers[question.key].trim() }));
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
      faqs: [...required, ...state.faqs.map((line) => ({ question: line.question.trim(), answer: line.answer.trim() }))],
      locationDescription: state.locationDescription.trim(),
      included: state.included.map((row) => row.item.trim()).filter(Boolean),
      extraFees,
      noExtraFees: state.noExtraFees,
      photos: state.photos.map((photo) => ({ photoId: photo.photoId, caption: photo.caption.trim(), kind: photo.kind })),
      videos: state.videos.map((video) => ({ url: video.url.trim(), title: video.title.trim() })),
    },
  };
};

// The editor section a link opens at: a section key, or "requiredQuestions".
export const editorAnchor = (section: string) => `info-edit-${section}`;
