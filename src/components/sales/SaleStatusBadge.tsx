import StatusBadge from "@/components/shared/StatusBadge";
import { INSTALMENT_STATE_LABELS, SALE_STATUS_LABELS } from "@/resources/salesCard";
import { BadgeTone, InstalmentState, SaleStatus } from "@/utils/enum";

// Paid is emerald, overdue rose; every badge has an icon and a word.
const SALE_TONES: Record<SaleStatus, BadgeTone> = {
  [SaleStatus.OnTrack]: BadgeTone.Neutral,
  [SaleStatus.Overdue]: BadgeTone.Overdue,
  [SaleStatus.FullyPaid]: BadgeTone.Good,
  [SaleStatus.Cancelled]: BadgeTone.Bad,
};

const INSTALMENT_TONES: Record<InstalmentState, BadgeTone> = {
  [InstalmentState.Paid]: BadgeTone.Good,
  [InstalmentState.PartPaid]: BadgeTone.Pending,
  [InstalmentState.Overdue]: BadgeTone.Overdue,
  [InstalmentState.Upcoming]: BadgeTone.Neutral,
};

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  return <StatusBadge label={SALE_STATUS_LABELS[status]} tone={SALE_TONES[status]} />;
}

export function InstalmentStateBadge({ state }: { state: InstalmentState }) {
  return <StatusBadge label={INSTALMENT_STATE_LABELS[state]} tone={INSTALMENT_TONES[state]} />;
}
