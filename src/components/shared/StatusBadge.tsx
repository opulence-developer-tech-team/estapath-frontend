import Icon from "@/components/shared/Icon";
import { cn } from "@/lib/utils";
import { StatusBadgeProps } from "@/types/shared";
import { BadgeTone, IconName } from "@/utils/enum";

// Every pair passes WCAG AA, and every badge shows an icon and the state in
// words: colour is never the only signal (P3-UI B2).
const TONES: Record<BadgeTone, { classes: string; icon: IconName }> = {
  [BadgeTone.Neutral]: { classes: "bg-cf1f5f9 text-c334155", icon: IconName.Dot },
  [BadgeTone.Good]: { classes: "bg-cecfdf5 text-c047857", icon: IconName.Check },
  [BadgeTone.Bad]: { classes: "bg-cfdeceb text-cb42318", icon: IconName.Cross },
  [BadgeTone.Pending]: { classes: "bg-ce4edfb text-c1d4b99", icon: IconName.Clock },
  [BadgeTone.Overdue]: { classes: "bg-cfff1f2 text-cbe123c", icon: IconName.Alert },
  [BadgeTone.Rejected]: { classes: "bg-cfbe6e6 text-ca81e1e", icon: IconName.Ban },
  [BadgeTone.Ai]: { classes: "bg-cf5f3ff text-c5b21b6", icon: IconName.Sparkle },
};

export default function StatusBadge({ label, tone }: StatusBadgeProps) {
  const { classes, icon } = TONES[tone];
  return (
    <span className={cn("inline-flex h-7 items-center gap-1 rounded-full pr-2.5 pl-2 text-c12 font-inter-600", classes)}>
      <Icon name={icon} className="size-3.5" />
      {/* Sentence case like the rest of the app: only the first letter is raised (raw values such as "ok"). */}
      <span className="inline-block first-letter:uppercase">{label}</span>
    </span>
  );
}
