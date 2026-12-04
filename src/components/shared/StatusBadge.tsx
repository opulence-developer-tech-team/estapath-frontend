import { cn } from "@/lib/utils";
import { StatusBadgeProps } from "@/types/shared";
import { BadgeTone } from "@/utils/enum";

// Every pair passes WCAG AA, and the label always says the state in words:
// colour is never the only signal.
const TONE_CLASSES: Record<BadgeTone, string> = {
  [BadgeTone.Neutral]: "bg-cedf1ef text-c3a4842",
  [BadgeTone.Good]: "bg-ce3f4e8 text-c17643a",
  [BadgeTone.Bad]: "bg-cfdeceb text-cb42318",
  [BadgeTone.Pending]: "bg-ce4edfb text-c1d4b99",
  [BadgeTone.Overdue]: "bg-cfdecdc text-c9a3b0c",
  [BadgeTone.Rejected]: "bg-cfbe6e6 text-ca81e1e",
};

export default function StatusBadge({ label, tone }: StatusBadgeProps) {
  return (
    <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-c12 font-inter-600 capitalize", TONE_CLASSES[tone])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
