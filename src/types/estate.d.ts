import { EstateStatus } from "@/utils/enum";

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
}

// Mirrors IPublicEstate.
export interface PublicEstate {
  id: string;
  name: string;
  location: EstateLocation;
  description?: string;
  status: EstateStatus;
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
}

export interface EstateIdProps {
  estateId: string;
}

export interface EstateFormProps {
  estate?: PublicEstate;
}

export interface EstateCardProps {
  estate: PublicEstate;
}

export interface EstateShellProps {
  // `refresh` reloads the estate (its counts) after a change on the tab.
  children: (estate: PublicEstate, refresh: () => void) => React.ReactNode;
}

export interface EstateAboutProps {
  estate: PublicEstate;
}
