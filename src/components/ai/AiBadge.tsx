import StatusBadge from "@/components/shared/StatusBadge";
import { aiBadge } from "@/resources/ai";
import { EstateSummary } from "@/types/estate";

// "AI ready" / "AI not active: N items missing" for one estate.
export default function AiBadge({ ai }: { ai: EstateSummary["ai"] }) {
  const { label, tone } = aiBadge(ai);
  return <StatusBadge label={label} tone={tone} />;
}
