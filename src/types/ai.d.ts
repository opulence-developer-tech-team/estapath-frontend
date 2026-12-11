import { AiImpactChange, AiLimitLevel, AiModel, AiReadinessItem, AiRunOutcome, AiSuggestionStatus, AiTask, EstateAiState, SuggestionDecision } from "@/utils/enum";
import { PublicEstate } from "@/types/estate";

// Mirrors estapath-backend/src/ai/interface.ts (Phase 5a).
export interface MissingItem {
  item: AiReadinessItem;
  label: string;
  details: string[];
}

export interface EstateReadiness {
  ready: boolean;
  approvedVersion: number | null;
  missing: MissingItem[];
  missingCount: number;
}

export interface EstateAiStatus {
  enabled: boolean;
  state: EstateAiState;
  changedAt?: string;
  readiness: EstateReadiness;
}

export interface AiImpact {
  enabled: boolean;
  readyNow: boolean;
  readyAfter: boolean;
  wouldDeactivate: boolean;
  missingAfter: MissingItem[];
}

export interface AiLimit {
  allowanceMicroUsd: number;
  spentMicroUsd: number;
  percent: number;
  level: AiLimitLevel;
}

export interface AiRunSummary {
  id: string;
  task: AiTask;
  model: AiModel;
  outcome: AiRunOutcome;
  errorCode?: string;
  estate?: { id: string; name: string };
  inputTokens: number;
  outputTokens: number;
  costMicroUsd: number;
  latencyMs: number;
  suggestionCount: number;
  requestedBy: { id: string; name: string } | null;
  createdAt: string;
}

export interface AiUsage {
  month: string;
  plan: string;
  organization: AiLimit;
  warnAtPercent: number;
  models: Record<AiTask, AiModel>;
  totals: { task: AiTask; runs: number; costMicroUsd: number; inputTokens: number; outputTokens: number }[];
  runs: AiRunSummary[];
}

// Mirrors IPublicAiSuggestion.
export interface PublicAiSuggestion {
  id: string;
  kind: string;
  estateId: string;
  model: AiModel;
  question: string;
  reason: string;
  status: AiSuggestionStatus;
  editedQuestion?: string;
  decidedAt?: string;
  expiresAt: string;
  createdAt: string;
}

export interface EstateAiPanelProps {
  estate: PublicEstate;
  onChange: () => void;
}

export interface AiBadgeProps {
  state: EstateAiState;
  missingCount: number;
}

export interface MissingListProps {
  estateId: string;
  missing: MissingItem[];
}

export interface SuggestionCardProps {
  suggestion: PublicAiSuggestion;
  // The panel takes the card off the list at once and sends the decision.
  onDecide: (decision: SuggestionDecision, body?: object) => void;
}

export interface AiImpactChangeInput {
  change: AiImpactChange;
  targetId?: string;
}

export interface AiSpendMeterProps {
  label: string;
  percent: number;
  level: AiLimitLevel;
  message: string;
}
