import StatusBadge from "@/components/shared/StatusBadge";
import { STAGE_LABELS } from "@/resources/buyers";
import { BadgeTone, BuyerStage } from "@/utils/enum";

// Early stages neutral, inspections pending, a sale good, lost bad. The
// label always names the stage: colour is never the only signal.
const STAGE_TONES: Record<BuyerStage, BadgeTone> = {
  [BuyerStage.Enquiry]: BadgeTone.Neutral,
  [BuyerStage.Contacted]: BadgeTone.Neutral,
  [BuyerStage.Qualified]: BadgeTone.Neutral,
  [BuyerStage.InspectionScheduled]: BadgeTone.Pending,
  [BuyerStage.InspectionCompleted]: BadgeTone.Pending,
  [BuyerStage.Negotiation]: BadgeTone.Pending,
  [BuyerStage.Purchased]: BadgeTone.Good,
  [BuyerStage.PayingInstalments]: BadgeTone.Good,
  [BuyerStage.FullyPaid]: BadgeTone.Good,
  [BuyerStage.Lost]: BadgeTone.Bad,
};

export default function StageBadge({ stage }: { stage: BuyerStage }) {
  return <StatusBadge label={STAGE_LABELS[stage]} tone={STAGE_TONES[stage]} />;
}
