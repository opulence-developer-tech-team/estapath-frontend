import { ServerScreenProps } from "@/types/serverData";
import { OrganizationMarket, PublicEstate } from "@/types/estate";
import { PublicCampaign } from "@/types/campaign";
import { PublicInspection } from "@/types/inspection";
import { BuyerSalesData } from "@/types/sale";
import { SentQuestion, SentSheetProps } from "@/types/today";
import { PublicUser } from "@/types/user";
import { ReceiptToTell } from "@/types/issuedReceipt";
import { BuyerLocationType, BuyerSource, BuyerStage, CallDirection, CallOutcome, ComposerKind, DraftSource, LostReason, MessageChannel, MessagePurpose, DayPurpose, PaperPurpose, PreferredChannel, SystemEventType, TimelineKind, UnitType } from "@/utils/enum";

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
  // 5d: "Do not contact" in the list (correction 2.3).
  optedOut: boolean;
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
  // 5d (13 §6.6): who marked "asked not to be contacted", and when.
  optedOutAt?: string;
  optedOutBy?: { id: string; name?: string };
  // 5d (13 §4.5, correction 2.9): the chat summary a person kept, with the dates read.
  aiSummary?: { text: string; keptAt: string; keptBy: { id: string; name?: string }; chatImportId: string; readFrom?: string; readTo?: string; readMessages?: number; ofMessages?: number };
  salesAutomation: boolean;
  paymentReminders: boolean;
  // While the pause lasts (15 §5.3).
  paymentRemindersPausedUntil?: string;
  pauseReason?: string;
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
  // The receipt of ours it is about; its number, whatever the words say.
  receipt?: { id: string; number: string; paymentId: string };
  call?: { direction: CallDirection; outcome: CallOutcome; startedAt: string; durationSeconds?: number; notes?: string };
  // A message someone said they sent from their own phone (15 §8.3).
  message?: { channel: MessageChannel; purpose: MessagePurpose | PaperPurpose | DayPurpose; body: string; draftSource: DraftSource; edited: boolean; buyerAsked?: boolean; statementOn?: string; notSent?: { at: string; by?: string } };
  // Shown before the server has saved it (an optimistic note).
  pending?: boolean;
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
  // Shows a change before the server confirms it (Part B: safe, reversible
  // actions only), and puts the buyer back if it refuses. Nothing reloads.
  onPreview?: (buyer: PublicBuyer) => void;
}

export interface BuyerTimelineProps {
  buyerId: string;
  version: number;
  // After a note or call is added: the buyer as it now is (a call can move
  // "last contact"), or nothing.
  onLogged: (buyer?: PublicBuyer) => void;
  // A message was marked as not sent: the buyer is read again.
  onUndone: () => void;
  // The web server's first page, for the first render only (doc 10 §8).
  initial?: TimelinePage | null;
}

export interface MessageCardProps {
  buyer: PublicBuyer;
  onLogged: () => void;
}

export interface MessageWriterProps {
  buyer: PublicBuyer;
  writing: boolean;
  asked: SentQuestion | null;
  onAsk: (question: SentQuestion) => void;
  onClose: () => void;
  onAnswered: SentSheetProps["onAnswered"];
}

export interface PauseRemindersProps {
  buyer: PublicBuyer;
  onChange: (buyer: PublicBuyer) => void;
}

export interface TeamOption {
  value: string;
  label: string;
}

export interface TimelineComposerProps {
  buyerId: string;
  onLogged: (buyer?: PublicBuyer) => void;
  // A note is handed to the timeline, which shows it at once (Part B).
  onNote: (body: string) => void;
  // A note the server refused, put back with the reason.
  noteBack: { body: string; error: string; at: number } | null;
}

export interface ComposerFormProps extends TimelineComposerProps {
  kind: ComposerKind;
  openedAt: string;
  onClose: () => void;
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

export interface BuyersPanelProps extends ServerScreenProps<[BuyerPage]> {
  // From the address (the dashboard's links): ?stage=…&enquiredFrom=…
  initialStage?: BuyerStage;
  enquiredFrom?: string;
  who?: BuyerWho;
}

// The list's first filters, from its address.
export interface BuyerFilters {
  stage?: BuyerStage;
  since?: string;
  who?: BuyerWho;
}

// Whose buyers, from a line on the Owner's Today (Phase 6).
export interface BuyerWho {
  noRep?: boolean;
  imported?: boolean;
  repId?: string;
}

// Doc 10 §8: what the web server reads for a buyer's page, each card's part
// for its first render only. team: Owner/Admins only; estates and campaign
// only when the buyer has them.
export interface BuyerPageData {
  buyer: PublicBuyer;
  receiptsToTell: ReceiptToTell[];
  sales: BuyerSalesData;
  inspections: PublicInspection[];
  timeline: TimelinePage;
  market: OrganizationMarket;
  team: PublicUser[] | null;
  estates: PublicEstate[] | null;
  campaign: PublicCampaign | null;
}

export interface AssignmentCardProps extends BuyerCardProps {
  initialTeam?: PublicUser[] | null;
}
