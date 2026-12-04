import { PropertyInfoSection } from "@/types/propertyInfo";
import { InfrastructureStatus, PropertyInfoStatus, TitleDocumentStatus, Weekday } from "@/utils/enum";

export const propertyInfoContent = {
  title: "Property information",
  intro: "What your team and the AI may tell buyers about this estate. The AI only ever uses the approved version.",
  loading: "Loading property information…",
  noneApproved: "No approved information yet.",
  noneApprovedRep: "No approved information yet. Ask an Owner or Admin to add and approve it.",
  nothingWritten: "Nothing written yet.",
  approvedHeading: (version: number) => `Approved version ${version}`,
  approvedOn: (date: string) => `Approved ${date}`,
  draftHeading: (version: number) => `Draft version ${version}`,
  draftBasedOn: (version?: number) => (version ? `Started from approved version ${version}. Not used by the AI until approved.` : "Not used by the AI until approved."),
  startEditing: "Edit information",
  startFirst: "Write the information",
  continueEditing: "Continue editing",
  review: "Review and approve",
  discard: "Discard draft",
  confirmDiscard: "Discard this draft? It is kept in the history but can't be used.",
  history: "Version history",
  historyLabel: "Versions",
  // Editor
  editorTitle: (version: number) => `Edit draft version ${version}`,
  save: "Save draft",
  cancel: "Cancel",
  remove: "Remove",
  badPrice: (row: number) => `Price ${row}: please enter the price as a number, for example 15000000.`,
  // Review
  reviewTitle: (version: number) => `Review draft version ${version}`,
  changedSince: (version: number) => `Changed since version ${version}`,
  firstVersion: "This is the first version: everything below will be used.",
  noChanges: (version: number) => `No changes since version ${version}.`,
  changedBadge: "Changed",
  approveNote: "Once approved, this version can never change. Your team and the AI use it from then on; to change it later, edit and approve a new version.",
  approve: "Approve this version",
  back: "Back",
};

export const SECTION_LABELS: Record<PropertyInfoSection, string> = {
  prices: "Prices",
  paymentPlans: "Payment plans",
  titleDocuments: "Title documents",
  infrastructure: "Infrastructure",
  inspection: "Inspection",
  approvedOffers: "Offers",
  faqs: "Questions buyers ask",
  locationDescription: "Location",
};

export const editorContent = {
  prices: { add: "Add price", row: (n: number) => `Price ${n}`, hint: "Prices by unit type and size, as buyers should be told them." },
  unitType: "Unit type",
  sizeLabel: "Size",
  sizeLabelHint: "For example 500 sqm, or 4-bedroom.",
  price: (currency: string) => `Price (${currency})`,
  note: "Note (optional)",
  paymentPlans: { add: "Add payment plan", row: (n: number) => `Payment plan ${n}`, hint: "From this estate's payment plans, in your words." },
  plan: "Plan",
  choosePlan: "Choose…",
  summary: "How to describe it",
  titleDocuments: { add: "Add title document", row: (n: number) => `Title document ${n}`, hint: "Only documents you can show a buyer." },
  documentType: "Document",
  documentStatus: "Status",
  infrastructure: { add: "Add item", row: (n: number) => `Infrastructure ${n}`, hint: "Roads, fence, power, water, drainage …" },
  item: "Item",
  itemStatus: "Status",
  inspectionDays: "Inspection days",
  inspectionTimes: "Times",
  inspectionTimesHint: "For example 10am to 2pm.",
  meetingPoint: "Meeting point",
  videoAvailable: "Video inspection available",
  approvedOffers: { add: "Add offer", row: (n: number) => `Offer ${n}`, hint: "Only offers you have approved. The AI never invents a discount." },
  offerCode: "Code (optional)",
  offerDescription: "Offer",
  validUntil: "Valid until (optional)",
  faqs: { add: "Add question", row: (n: number) => `Question ${n}`, hint: "Common questions and the answers your team gives." },
  question: "Question",
  answer: "Answer",
  locationDescription: "How to describe the location",
  locationDescriptionHint: "Landmarks, travel times, what is nearby.",
};

export const VERSION_STATUS_LABELS: Record<PropertyInfoStatus, string> = {
  [PropertyInfoStatus.Draft]: "Draft",
  [PropertyInfoStatus.Approved]: "Approved",
  [PropertyInfoStatus.Discarded]: "Discarded",
};

export const TITLE_STATUS_LABELS: Record<TitleDocumentStatus, string> = {
  [TitleDocumentStatus.Obtained]: "Obtained",
  [TitleDocumentStatus.InProgress]: "In progress",
  [TitleDocumentStatus.NotStarted]: "Not started",
};

export const INFRASTRUCTURE_STATUS_LABELS: Record<InfrastructureStatus, string> = {
  [InfrastructureStatus.Done]: "Done",
  [InfrastructureStatus.InProgress]: "In progress",
  [InfrastructureStatus.Planned]: "Planned",
};

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  [Weekday.Monday]: "Monday",
  [Weekday.Tuesday]: "Tuesday",
  [Weekday.Wednesday]: "Wednesday",
  [Weekday.Thursday]: "Thursday",
  [Weekday.Friday]: "Friday",
  [Weekday.Saturday]: "Saturday",
  [Weekday.Sunday]: "Sunday",
};
