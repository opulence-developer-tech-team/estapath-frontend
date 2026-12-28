import { cn } from "@/lib/utils";
import { IMPORT_STEP_LABELS, importsContent } from "@/resources/imports";
import { ImportStep } from "@/utils/importEnum";

const STEPS = Object.values(ImportStep);

// Upload → map → review → check totals → confirm (09 §4). The current step
// is named in words, not only by colour; steps before it are done.
export default function ImportSteps({ current }: { current: ImportStep }) {
  const index = STEPS.indexOf(current);
  return (
    <nav aria-label={importsContent.steps} className="mb-4">
      <p className="mb-2 text-c14 font-inter-600 text-c0f172a sm:sr-only">{importsContent.stepOf(index + 1, STEPS.length, IMPORT_STEP_LABELS[current])}</p>
      <ol className="flex gap-1">
        {STEPS.map((step, position) => (
          <li
            key={step}
            aria-current={step === current ? "step" : undefined}
            className={cn(
              "flex flex-1 flex-col gap-1 border-t-4 pt-1 text-c12 font-inter-600",
              position < index ? "border-c1a5c48 text-c1a5c48" : position === index ? "border-c1a5c48 text-c0f172a" : "border-ce2e8f0 text-c5b6b80"
            )}
          >
            <span className="hidden sm:inline">
              {position + 1}. {IMPORT_STEP_LABELS[step]}
            </span>
            <span className="sr-only sm:hidden">{IMPORT_STEP_LABELS[step]}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}
