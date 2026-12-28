import { InspectionStatus, InspectionType, InterestLevel, OutcomeField } from "@/utils/enum";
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
  // Marked as Came at a group day, and nobody was asked how it went yet.
  needsOutcome: boolean;
  outcome?: {
    interestLevel?: InterestLevel;
    objections: string[];
    notes?: string;
    unitIdsOfInterest: string[];
    nextAction?: string;
    nextActionAt?: string;
    // 5d: the rep's own note, as typed; the draft it was filled from.
    repNote?: string;
    aiSuggestionId?: string;
  };
  handledBy?: { id: string; name: string };
  // The group day this visit is on, and how many come with the buyer (17 §B).
  day?: { id: string; guests: number };
  createdAt: string;
}

export interface BuyerInspectionsProps {
  buyer: PublicBuyer;
  onChange: (buyer?: PublicBuyer) => void;
  // The web server's list, for the first render only (doc 10 §8).
  initial?: PublicInspection[] | null;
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

// 5d (13 §8): what Fill in with AI proposes, after the server checked it.
// Mirrors IPublicOutcomeDraft in estapath-backend/src/inspection/interface.ts.
export interface OutcomeDraft {
  suggestionId: string;
  proposal: {
    interestLevel: InterestLevel | null;
    objections: string[];
    notes: string | null;
    units: { id: string; label: string }[];
    nextAction: string | null;
    nextActionAt: string | null;
  };
  unitsNotFound: string[];
  dropped: OutcomeField[];
  expiresAt: string;
}

export interface OutcomeFormProps {
  inspection: Pick<PublicInspection, "id">;
  // Phase 6 (3.4): a follow-up already set for a later day, said above the field.
  planned?: string;
  // Marked as Came at a group day: only how it went is saved (17 §B4).
  hasCame?: boolean;
  onSaved: (inspection: PublicInspection, buyer?: PublicBuyer) => void;
  onClose: () => void;
}
