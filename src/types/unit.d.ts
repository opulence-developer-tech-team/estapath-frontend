import { UnitStatus, UnitType } from "@/utils/enum";
import { OrganizationMarket, PublicEstate } from "@/types/estate";

// Mirrors IUnitSize in estapath-backend/src/unit/interface.ts.
export interface UnitSize {
  value: number;
  unit: string;
}

// Mirrors IPublicUnit.
export interface PublicUnit {
  id: string;
  estateId: string;
  label: string;
  type: UnitType;
  size: UnitSize;
  priceMinor: number;
  currency: string;
  status: UnitStatus;
  statusChangedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UnitsPanelProps {
  estate: PublicEstate;
  onChange: () => void;
}

export interface UnitFormProps {
  estateId: string;
  market: OrganizationMarket;
  unit?: PublicUnit;
  onSaved: () => void;
  onCancel: () => void;
}

export interface UnitRowProps {
  unit: PublicUnit;
  locale: string;
  canChange: boolean;
  busy: boolean;
  // Phone: the row is compact and its actions open when tapped.
  // Desktop: the row is a table line with its actions always shown.
  isDesktop: boolean;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onStatus: (status: UnitStatus) => void;
  onRemove: () => void;
}
