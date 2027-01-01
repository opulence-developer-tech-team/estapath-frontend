import Icon from "@/components/shared/Icon";
import Link from "@/components/shared/PageLink";
import { cn } from "@/lib/utils";
import { CHECKLIST_WORDS, checklistContent } from "@/resources/checklist";
import { ChecklistRowProps } from "@/types/setup";
import { IconName, SetupStep, SetupStepState } from "@/utils/enum";
import { REQUIRED_STEPS } from "@/utils/setup";

const NOTE = "shrink-0 text-right text-c12 font-inter-500 text-c5b6b80";

// One step of the list: done, waiting, skipped or to do. Nothing is ticked by
// hand; a step is done when the records say so.
export default function ChecklistRow({ step, state, label, href, busy, onSkip }: ChecklistRowProps) {
  const name = label ?? CHECKLIST_WORDS[step].label;
  const done = state === SetupStepState.Done;
  const skipped = state === SetupStepState.Skipped;
  const required = (REQUIRED_STEPS as readonly SetupStep[]).includes(step);
  return (
    <li className="flex min-h-12 items-center gap-3 border-b border-cf1f5f9 last:border-b-0">
      {done ? <Icon name={IconName.Check} className="size-6 shrink-0 text-c1a5c48" /> : <span aria-hidden className="size-6 shrink-0 rounded-full border-2 border-c7c8ba1" />}
      {href ? (
        <Link href={href} className={cn("flex min-h-12 min-w-0 flex-1 items-center py-2 text-c16 hover:underline", skipped ? "text-c5b6b80" : "text-c0f172a")}>
          {name}
        </Link>
      ) : (
        <span className={cn("min-w-0 flex-1 py-2 text-c16", skipped ? "text-c5b6b80" : "text-c0f172a")}>{name}</span>
      )}
      {done && <span className={NOTE}>{checklistContent.stepDone}</span>}
      {state === SetupStepState.Later && <span className={NOTE}>{checklistContent.after[step]}</span>}
      {!required && (state === SetupStepState.Open || skipped) && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onSkip(step, !skipped)}
          aria-label={skipped ? checklistContent.askAgainLabel(name) : checklistContent.skipLabel(name)}
          className="min-h-12 shrink-0 text-right text-c12 font-inter-600 text-c5b6b80 hover:text-c0f172a disabled:opacity-60"
        >
          {skipped ? checklistContent.askAgain : checklistContent.skip}
        </button>
      )}
    </li>
  );
}
