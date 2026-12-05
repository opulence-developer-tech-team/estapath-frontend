import { InspectionStatus, InspectionType, InterestLevel } from "@/utils/enum";
import { PublicBuyer } from "@/types/buyer";

// Mirrors IPublicInspection in estapath-backend/src/inspection/interface.ts.
export interface PublicInspection {
  id: string;
  buyer: { id: string; name: string };
  estate: { id: string; name: string };
  unit?: { id: string; label: string };
  type: InspectionType;
  scheduledAt: string;
  timezone: string;
  status: InspectionStatus;
  statusChangedAt: string;
  cancelReason?: string;
  outcome?: {
    interestLevel?: InterestLevel;
    objections: string[];
    notes?: string;
    unitIdsOfInterest: string[];
    nextAction?: string;
    nextActionAt?: string;
  };
  handledBy?: { id: string; name: string };
  createdAt: string;
}

export interface BuyerInspectionsProps {
  buyer: PublicBuyer;
  onChange: (buyer?: PublicBuyer) => void;
}

export interface InspectionFormProps {
  buyer: PublicBuyer;
  inspection?: PublicInspection;
  onDone: (inspection: PublicInspection, buyer?: PublicBuyer) => void;
  onCancel: () => void;
}

export interface InspectionRowProps {
  inspection: PublicInspection;
  buyer: PublicBuyer;
  onChange: (inspection: PublicInspection, buyer?: PublicBuyer) => void;
}
