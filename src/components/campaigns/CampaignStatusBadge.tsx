import StatusBadge from "@/components/shared/StatusBadge";
import { CAMPAIGN_STATUS_LABELS } from "@/resources/campaigns";
import { BadgeTone, CampaignStatus } from "@/utils/enum";

const TONES: Record<CampaignStatus, BadgeTone> = {
  [CampaignStatus.Active]: BadgeTone.Good,
  [CampaignStatus.Paused]: BadgeTone.Pending,
  [CampaignStatus.Ended]: BadgeTone.Neutral,
};

export default function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return <StatusBadge label={CAMPAIGN_STATUS_LABELS[status]} tone={TONES[status]} />;
}
