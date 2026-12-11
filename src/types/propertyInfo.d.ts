import { FeeTiming, InfrastructureStatus, PhotoKind, PropertyInfoStatus, TitleDocumentStatus, UnitType, VideoHost, Weekday } from "@/utils/enum";
import { OrganizationMarket, PublicEstate } from "@/types/estate";
import { PublicPaymentPlan } from "@/types/paymentPlan";
import { HouseDetails, HouseDraft } from "@/types/unit";

// Mirrors IPropertyInfoContent in estapath-backend/src/propertyInfo/interface.ts.
export interface PriceLine {
  unitType: UnitType;
  sizeLabel?: string;
  house?: HouseDetails;
  priceMinor: number;
  currency: string;
  note?: string;
}

export interface PlanLine {
  paymentPlanId: string;
  summary: string;
}

export interface TitleDocumentLine {
  type: string;
  status: TitleDocumentStatus;
  note?: string;
}

export interface InfrastructureLine {
  item: string;
  status: InfrastructureStatus;
  note?: string;
}

export interface Inspection {
  days: Weekday[];
  times?: string;
  meetingPoint?: string;
  videoAvailable: boolean;
}

export interface OfferLine {
  code?: string;
  description: string;
  validUntil?: string | null;
}

export interface FaqLine {
  // One of the market's required questions, or absent.
  key?: string;
  question: string;
  answer: string;
}

export interface ExtraFeeLine {
  name: string;
  amountMinor: number;
  currency: string;
  whenPaid: FeeTiming;
  note?: string;
}

// A photo in the order shown; the first is the cover (10 December).
export interface PhotoLine {
  photoId: string;
  caption?: string;
  kind: PhotoKind;
}

export interface VideoLine {
  url: string;
  title: string;
  host: VideoHost;
}

export interface PropertyInfoContent {
  prices: PriceLine[];
  paymentPlans: PlanLine[];
  titleDocuments: TitleDocumentLine[];
  infrastructure: InfrastructureLine[];
  inspection: Inspection;
  approvedOffers: OfferLine[];
  faqs: FaqLine[];
  locationDescription?: string;
  // Phase 5a (absent on versions approved before it).
  included?: string[];
  extraFees?: ExtraFeeLine[];
  noExtraFees?: boolean;
  // 10 December (absent on versions approved before it).
  photos?: PhotoLine[];
  videos?: VideoLine[];
}

// The sections shown and compared; "No extra fees" belongs to extraFees.
export type PropertyInfoSection = Exclude<keyof PropertyInfoContent, "noExtraFees">;

// Mirrors IPublicVersionSummary and IPublicVersion.
export interface VersionSummary {
  id: string;
  estateId: string;
  version: number;
  status: PropertyInfoStatus;
  basedOnVersion?: number;
  createdAt: string;
  updatedAt: string;
  approvedAt?: string;
}

export interface PublicVersion extends VersionSummary {
  content: PropertyInfoContent;
  contentHash: string;
}

// The editor's rows: amounts and dates as typed.
export interface PriceRow {
  unitType: UnitType;
  sizeLabel: string;
  house: HouseDraft;
  price: string;
  note: string;
}

export interface OfferRow {
  code: string;
  description: string;
  validUntil: string;
}

export interface FeeRow {
  name: string;
  amount: string;
  whenPaid: FeeTiming;
  note: string;
}

export interface EditorState {
  prices: PriceRow[];
  paymentPlans: PlanLine[];
  titleDocuments: { type: string; status: TitleDocumentStatus; note: string }[];
  infrastructure: { item: string; status: InfrastructureStatus; note: string }[];
  inspection: { days: Weekday[]; times: string; meetingPoint: string; videoAvailable: boolean };
  approvedOffers: OfferRow[];
  // The market's required questions, by key; then everyone else's questions.
  requiredAnswers: Record<string, string>;
  faqs: { question: string; answer: string }[];
  locationDescription: string;
  included: { item: string }[];
  extraFees: FeeRow[];
  noExtraFees: boolean;
  photos: { photoId: string; caption: string; kind: PhotoKind }[];
  videos: { url: string; title: string }[];
}

export interface PropertyInfoPanelProps {
  estate: PublicEstate;
  onChange: () => void;
}

export interface PropertyInfoViewProps {
  content: PropertyInfoContent;
  market: OrganizationMarket;
  plans: PublicPaymentPlan[];
  // Sections to mark as changed (the approve view).
  changed?: PropertyInfoSection[];
}

export interface PropertyInfoEditorProps {
  draft: PublicVersion;
  market: OrganizationMarket;
  plans: PublicPaymentPlan[];
  onSaved: () => void;
  onCancel: () => void;
  // Scrolled to on open (a link from the AI's missing items).
  focusSection?: string | null;
}

export interface PropertyInfoReviewProps {
  estate: PublicEstate;
  draft: PublicVersion;
  basedOn: PublicVersion | null;
  market: OrganizationMarket;
  plans: PublicPaymentPlan[];
  onApproved: () => void;
  onBack: () => void;
}

export interface EditorRowsProps {
  // The section's anchor (links from the AI's missing items).
  id?: string;
  title: string;
  hint?: string;
  count: number;
  max: number;
  addLabel: string;
  rowLabel: (index: number) => string;
  onAdd: () => void;
  onRemove: (index: number) => void;
  children: (index: number) => React.ReactNode;
}

// Mirrors IPublicEstatePhoto.
export interface PublicEstatePhoto {
  id: string;
  estateId: string;
  width: number;
  height: number;
  createdAt: string;
}

export interface PhotoEditorProps {
  estateId: string;
  photos: EditorState["photos"];
  onChange: (photos: EditorState["photos"]) => void;
}
