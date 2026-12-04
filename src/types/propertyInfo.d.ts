import { InfrastructureStatus, PropertyInfoStatus, TitleDocumentStatus, UnitType, Weekday } from "@/utils/enum";
import { OrganizationMarket, PublicEstate } from "@/types/estate";
import { PublicPaymentPlan } from "@/types/paymentPlan";

// Mirrors IPropertyInfoContent in estapath-backend/src/propertyInfo/interface.ts.
export interface PriceLine {
  unitType: UnitType;
  sizeLabel?: string;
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
  question: string;
  answer: string;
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
}

export type PropertyInfoSection = keyof PropertyInfoContent;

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
  price: string;
  note: string;
}

export interface OfferRow {
  code: string;
  description: string;
  validUntil: string;
}

export interface EditorState {
  prices: PriceRow[];
  paymentPlans: PlanLine[];
  titleDocuments: { type: string; status: TitleDocumentStatus; note: string }[];
  infrastructure: { item: string; status: InfrastructureStatus; note: string }[];
  inspection: { days: Weekday[]; times: string; meetingPoint: string; videoAvailable: boolean };
  approvedOffers: OfferRow[];
  faqs: FaqLine[];
  locationDescription: string;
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
}

export interface PropertyInfoReviewProps {
  draft: PublicVersion;
  basedOn: PublicVersion | null;
  market: OrganizationMarket;
  plans: PublicPaymentPlan[];
  onApproved: () => void;
  onBack: () => void;
}

export interface EditorRowsProps {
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
