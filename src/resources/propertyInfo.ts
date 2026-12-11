import { PropertyInfoSection } from "@/types/propertyInfo";
import { FeeTiming, InfrastructureStatus, PhotoKind, PropertyInfoStatus, TitleDocumentStatus, VideoHost, Weekday } from "@/utils/enum";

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
  badHouse: (row: number, problem: string) => `Price ${row}: ${problem.charAt(0).toLowerCase()}${problem.slice(1)}`,
  badFee: (row: number) => `Extra fee ${row}: please enter the amount as a number, for example 250000.`,
  feesAndNone: 'Remove the extra fees, or untick "No extra fees".',
  // Review
  reviewTitle: (version: number) => `Review draft version ${version}`,
  changedSince: (version: number) => `Changed since version ${version}`,
  firstVersion: "This is the first version: everything below will be used.",
  noChanges: (version: number) => `No changes since version ${version}.`,
  changedBadge: "Changed",
  approveNote: "Once approved, this version can never change. Your team and the AI use it from then on; to change it later, edit and approve a new version.",
  approve: "Approve this version",
  back: "Back",
  // Before approving a version that would stop the AI (spec §15 item 13).
  confirmAiStops: (estate: string, missing: string[]) =>
    `Approving this version switches Estapath AI off in practice for ${estate}: it would be missing ${missing.join("; ")}. Buyers will be handled by a person until it is complete. Approve anyway?`,
  unanswered: (count: number) => `${count} ${count === 1 ? "question has" : "questions have"} no answer yet. Answer them before approving.`,
};

export const SECTION_LABELS: Record<PropertyInfoSection, string> = {
  prices: "Prices",
  paymentPlans: "Payment plans",
  titleDocuments: "Title documents",
  infrastructure: "Infrastructure",
  inspection: "Inspection",
  approvedOffers: "Offers",
  faqs: "Questions buyers ask",
  locationDescription: "Location and directions",
  included: "What's included",
  extraFees: "Extra fees",
  photos: "Photos",
  videos: "Video links",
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
  meetingPoint: "Meeting point",
  videoAvailable: "Video inspection available",
  approvedOffers: { add: "Add offer", row: (n: number) => `Offer ${n}`, hint: "Only offers you have approved. The AI never invents a discount." },
  offerCode: "Code (optional)",
  offerDescription: "Offer",
  validUntil: "Valid until (optional)",
  faqs: { add: "Add question", row: (n: number) => `Question ${n}`, hint: "Your own questions, and ones accepted from Estapath AI. Answer each before approving." },
  requiredQuestions: "Common buyer questions",
  requiredQuestionsHint: "Every buyer asks these. Estapath AI needs an answer to each before it can be switched on.",
  noAnswerYet: "No answer yet",
  included: { add: "Add item", row: (n: number) => `Included ${n}`, hint: "What the price includes: survey plan, fence, roads …" },
  includedItem: "Included",
  extraFees: { add: "Add extra fee", row: (n: number) => `Extra fee ${n}`, hint: "Fees on top of the price: development levy, legal fee, survey …" },
  feeName: "Fee",
  feeAmount: (currency: string) => `Amount (${currency})`,
  whenPaid: "When it's paid",
  noExtraFees: "No extra fees: the price is all a buyer pays",
  question: "Question",
  answer: "Answer",
  locationDescription: "How to describe the location",
  locationDescriptionHint: "Landmarks, travel times, what is nearby.",
  // Photos and video links (10 December).
  photosHint: "Site photos, the layout plan and the estate map. The first photo is the cover. Buyers see them only once this version is approved.",
  uploadPhotos: "Upload photos",
  uploading: (done: number, total: number) => `Uploading ${done} of ${total}…`,
  photoTypes: "JPEG, PNG or WebP, up to 12 MB each. Location and camera details are removed.",
  photoTooBig: (name: string) => `${name} is larger than 12 MB.`,
  photoRow: (n: number) => `Photo ${n}`,
  cover: "Cover",
  caption: "Caption (optional)",
  photoKind: "Shows",
  moveUp: "Move up",
  moveDown: "Move down",
  photoLimit: (max: number) => `At most ${max} photos.`,
  photoAlt: (n: number, caption?: string) => caption || `Estate photo ${n}`,
  photoLoading: "Loading photo…",
  photoFailed: "This photo couldn't be loaded.",
  videos: { add: "Add video link", row: (n: number) => `Video ${n}`, hint: "Links to videos on YouTube, Instagram, TikTok, Facebook or Google Drive. Buyers open them on that site." },
  videoUrl: "Video link",
  videoTitle: "Video title",
  badVideo: (row: number) => `Video ${row}: use an https:// link from YouTube, Instagram, TikTok, Facebook or Google Drive.`,
  openVideo: (title: string, host: string) => `${title} (opens ${host})`,
};

export const PHOTO_KIND_LABELS: Record<PhotoKind, string> = {
  [PhotoKind.Site]: "Site photo",
  [PhotoKind.LayoutPlan]: "Layout plan",
  [PhotoKind.EstateMap]: "Estate map",
};

export const VIDEO_HOST_LABELS: Record<VideoHost, string> = {
  [VideoHost.YouTube]: "YouTube",
  [VideoHost.Instagram]: "Instagram",
  [VideoHost.TikTok]: "TikTok",
  [VideoHost.Facebook]: "Facebook",
  [VideoHost.GoogleDrive]: "Google Drive",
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

export const FEE_TIMING_LABELS: Record<FeeTiming, string> = {
  [FeeTiming.WithDeposit]: "With the deposit",
  [FeeTiming.BeforeAllocation]: "Before allocation",
  [FeeTiming.WithDocuments]: "With the documents",
  [FeeTiming.BeforeBuilding]: "Before building",
  [FeeTiming.Yearly]: "Every year",
  [FeeTiming.Other]: "Other",
};
