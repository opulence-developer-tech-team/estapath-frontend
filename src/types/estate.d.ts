import { DateOrder, EstateAiState, EstateStatus, FeeTiming, InfrastructureStatus, PageVisitSource, PhotoKind, TitleDocumentStatus, UnitType, VideoHost, Weekday } from "@/utils/enum";
import { HouseDetails } from "@/types/unit";
import { InSetup } from "@/types/setup";

// Mirrors IEstateLocation in estapath-backend/src/estate/interface.ts.
export interface EstateLocation {
  region?: string;
  city?: string;
  area?: string;
  address?: string;
  mapUrl?: string;
}

// Mirrors IEstateSummary.
export interface EstateSummary {
  units: { total: number; available: number; reserved: number; sold: number; allocated: number };
  paymentPlans: number;
  propertyInfo: { approvedVersion: number | null; hasDraft: boolean };
  // Estapath AI (5a): "AI ready" / "AI not active: N items missing".
  ai: { enabled: boolean; state: EstateAiState; ready: boolean; missingCount: number };
}

// Mirrors IPublicEstatePage: the public page's state and address.
export interface EstatePageState {
  published: boolean;
  url?: string;
  searchEngines: boolean;
}

// Mirrors IPublicEstate.
export interface PublicEstate {
  id: string;
  name: string;
  location: EstateLocation;
  description?: string;
  status: EstateStatus;
  page: EstatePageState;
  summary?: EstateSummary;
  createdAt: string;
  updatedAt: string;
}

// Mirrors IOrganizationMarket in estapath-backend/src/market/interface.ts.
export interface OrganizationMarket {
  country: string;
  name: string;
  currency: string;
  locale: string;
  regions: string[];
  sizeUnits: string[];
  titleDocuments: { code: string; label: string }[];
  paymentMethods: string[];
  // The questions every buyer asks in this market; the AI needs each answered.
  buyerQuestions: { key: string; question: string }[];
  // How the market writes dates (5b: imports read 05/07/2026 by it).
  dateOrder?: DateOrder;
}

export interface EstateIdProps {
  estateId: string;
}

// The estate form's fields as typed, by their names.
export type KeptEstate = Partial<Record<string, string>>;

export interface EstateFormProps {
  estate?: PublicEstate;
  setup?: InSetup<KeptEstate>;
}

export interface EstateCardProps {
  estate: PublicEstate;
  // Selecting published estates to share in one message (10 December).
  selected?: boolean;
  onSelect?: (estateId: string, selected: boolean) => void;
}

export interface EstateShellProps {
  // `refresh` reloads the estate (its counts) after a change on the tab.
  children: (estate: PublicEstate, refresh: () => void) => React.ReactNode;
}

export interface EstateAboutProps {
  estate: PublicEstate;
}

// Mirrors IEstatePageView in estapath-backend/src/estatePage/interface.ts:
// what the public estate page shows (approved information only).
export interface EstatePageView {
  slug: string;
  name: string;
  location: EstateLocation;
  description?: string;
  directions?: string;
  // preview: a tiny blurred picture shown while the photo loads (Part B).
  photos: { id: string; caption?: string; kind: PhotoKind; width: number; height: number; preview?: string }[];
  videos: { url: string; title: string; host: VideoHost }[];
  availableUnits: { unitType: UnitType; size?: string; count: number }[];
  prices: { unitType: UnitType; sizeLabel?: string; house?: HouseDetails; priceMinor: number; currency: string; note?: string }[];
  paymentPlans: string[];
  included: string[];
  extraFees: { name: string; amountMinor: number; currency: string; whenPaid: FeeTiming; note?: string }[];
  noExtraFees: boolean;
  titleDocuments: { label: string; status: TitleDocumentStatus; note?: string }[];
  infrastructure: { item: string; status: InfrastructureStatus; note?: string }[];
  inspection: { days: Weekday[]; times?: string; meetingPoint?: string; videoAvailable: boolean };
  offers: { description: string; validUntil?: string | null }[];
  faqs: { question: string; answer: string }[];
  company: { name: string };
  locale: string;
  hasWhatsApp: boolean;
  searchEngines: boolean;
  version: number;
  approvedAt: string;
}

// A share from the app: one link per estate, each carrying the share's code.
export interface EstateShareLinks {
  code: string;
  links: { estateId: string; name: string; area?: string; city?: string; url: string }[];
}

// Mirrors IPageStats.
export interface EstatePageStats {
  days: number;
  views: number;
  enquiries: number;
  bySource: { source: PageVisitSource; label: string; views: number; enquiries: number }[];
}

export interface EstatePageCardProps {
  estate: PublicEstate;
  onChange: () => void;
}

export interface PublicEstatePageProps {
  page: EstatePageView;
  // Where the visit came from: a campaign link (?l=) or a share (?s=).
  source: { l?: string; s?: string };
}

export interface PagePhotoProps {
  src: string;
  srcSet?: string;
  sizes?: string;
  width: number;
  height: number;
  alt: string;
  preview?: string;
  // The first photo: fetched first, not lazily.
  priority?: boolean;
  className?: string;
}

// GET /organizations/current/market.
export interface MarketAnswer {
  market: OrganizationMarket;
}
