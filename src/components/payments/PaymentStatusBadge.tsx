import StatusBadge from "@/components/shared/StatusBadge";
import { PAYMENT_STATUS_LABELS } from "@/resources/payments";
import { BadgeTone, PaymentStatus } from "@/utils/enum";

// Confirmed money is emerald; every badge has an icon and a word.
const TONES: Record<PaymentStatus, BadgeTone> = {
  [PaymentStatus.PendingVerification]: BadgeTone.Pending,
  [PaymentStatus.Confirmed]: BadgeTone.Good,
  [PaymentStatus.Rejected]: BadgeTone.Rejected,
  [PaymentStatus.PartReversed]: BadgeTone.Bad,
  [PaymentStatus.Reversed]: BadgeTone.Bad,
  [PaymentStatus.PartRefunded]: BadgeTone.Neutral,
  [PaymentStatus.Refunded]: BadgeTone.Neutral,
};

export default function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <StatusBadge label={PAYMENT_STATUS_LABELS[status]} tone={TONES[status]} />;
}
