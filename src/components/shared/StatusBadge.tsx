import { cn } from "@/lib/utils";
import { StatusBadgeProps } from "@/types/shared";
import { BadgeTone } from "@/utils/enum";

const TONE_CLASSES: Record<BadgeTone, string> = {
  [BadgeTone.Neutral]: "bg-cf1f5f9 text-c334155",
  [BadgeTone.Good]: "bg-cf0fdf4 text-c15803d",
  [BadgeTone.Bad]: "bg-cfef2f2 text-cdc2626",
};

export default function StatusBadge({ label, tone }: StatusBadgeProps) {
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", TONE_CLASSES[tone])}>{label}</span>;
}
