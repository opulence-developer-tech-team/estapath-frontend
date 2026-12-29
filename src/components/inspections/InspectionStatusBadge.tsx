import StatusBadge from "@/components/shared/StatusBadge";
import { BadgeTone, InspectionStatus } from "@/utils/enum";
import { INSPECTION_STATUS_LABELS } from "@/resources/inspectionsCard";

const TONES: Record<InspectionStatus, BadgeTone> = {
  [InspectionStatus.Scheduled]: BadgeTone.Pending,
  [InspectionStatus.Completed]: BadgeTone.Good,
  [InspectionStatus.NoShow]: BadgeTone.Bad,
  [InspectionStatus.Cancelled]: BadgeTone.Neutral,
};

export default function InspectionStatusBadge({ status }: { status: InspectionStatus }) {
  return <StatusBadge label={INSPECTION_STATUS_LABELS[status]} tone={TONES[status]} />;
}
