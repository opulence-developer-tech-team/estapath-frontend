import { BuyerLocationType, BuyerSource, BuyerStage, CallDirection, CallOutcome, LostReason, PreferredChannel, SystemEventType, TimelineKind, UnitType } from "@/utils/enum";

// Mirrors IPublicBuyerSummary in estapath-backend/src/buyer/interface.ts.
export interface BuyerSummary {
  id: string;
  name: string;
  phoneE164?: string;
  stage: BuyerStage;
  source: BuyerSource;
  assignedUser?: { id: string; name: string };
  nextAction?: string;
  nextActionAt?: string;
  lastContactAt?: string;
  enquiredAt: string;
  updatedAt: string;
}

// Mirrors IPublicBuyer in estapath-backend/src/buyer/interface.ts.
export interface PublicBuyer extends BuyerSummary {
  locationType: BuyerLocationType;
  countryCode: string;
  city?: string;
  timezone: string;
  budgetMinMinor?: number;
  budgetMaxMinor?: number;
  currency: string;
  interests: { estateIds: string[]; unitTypes: UnitType[]; notes?: string };
  stageChangedAt: string;
  lostReason?: LostReason;
  lostNote?: string;
  preferredChannel: PreferredChannel;
  optedOut: boolean;
  salesAutomation: boolean;
  paymentReminders: boolean;
  hasSale: boolean;
  notes?: string;
  campaignId?: string;
  createdAt: string;
}

export type StageCounts = Record<BuyerStage, number> & { total: number };

// GET /buyers
export interface BuyerPage {
  buyers: BuyerSummary[];
  counts: StageCounts;
  nextCursor: string | null;
}

// Mirrors IPublicTimelineEvent in estapath-backend/src/timeline/interface.ts.
export interface TimelineEntry {
  id: string;
  kind: TimelineKind;
  occurredAt: string;
  actorType: string;
  actorUserId?: string;
  actorName?: string;
  eventType?: SystemEventType;
  data?: Record<string, unknown>;
  relatedEntity?: string;
  relatedEntityId?: string;
  body?: string;
  call?: { direction: CallDirection; outcome: CallOutcome; startedAt: string; durationSeconds?: number; notes?: string };
}

export interface TimelinePage {
  events: TimelineEntry[];
  nextCursor: string | null;
}

// 409 on POST /buyers (Q34).
export interface ExistingBuyer {
  id: string;
  name?: string;
  canOpen: boolean;
  assignedTo?: string;
}

export interface SimilarBuyer {
  id: string;
  name: string;
  canOpen: boolean;
  phoneHint?: string;
}

export interface BuyerRowProps {
  buyer: BuyerSummary;
  showAssignee: boolean;
  locale?: string;
  timezone?: string;
  // When the page loaded (ms), to mark overdue next actions.
  now: number;
}

export interface BuyerFormProps {
  buyer?: PublicBuyer;
}

export interface BuyerCardProps {
  buyer: PublicBuyer;
  onChange: (buyer: PublicBuyer) => void;
}

export interface BuyerTimelineProps {
  buyerId: string;
  version: number;
  // After a note or call is added: the buyer as it now is (a call can move
  // "last contact"), or nothing.
  onLogged: (buyer?: PublicBuyer) => void;
}

export interface TeamOption {
  value: string;
  label: string;
}

export interface TimelineComposerProps {
  buyerId: string;
  onLogged: (buyer?: PublicBuyer) => void;
}

export interface DetailsCardProps {
  buyer: PublicBuyer;
  estateNames: Map<string, string>;
}

export interface BuyerCampaignCardProps {
  buyer: PublicBuyer;
  campaignName?: string;
  onChange: (buyer: PublicBuyer) => void;
}

export interface ExportBuyersButtonProps {
  stage: BuyerStage | "";
  search: string;
  enquiredFrom?: string;
}

export interface BuyersPanelProps {
  // From the address (the dashboard's links): ?stage=…&enquiredFrom=…
  initialStage?: BuyerStage;
  enquiredFrom?: string;
}
