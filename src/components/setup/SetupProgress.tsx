import { cn } from "@/lib/utils";
import { setupContent } from "@/resources/setup";
import { SetupProgressProps } from "@/types/setup";

// Four bars and one line: which step this is.
export default function SetupProgress({ done, total }: SetupProgressProps) {
  return (
    <div className="mb-3">
      <div aria-hidden className="grid grid-flow-col gap-1.5">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={cn("h-1.5 rounded-full", index <= done ? "bg-c1a5c48" : "bg-ce2e8f0")} />
        ))}
      </div>
      <p className="mt-2 text-c14 text-c5b6b80">{setupContent.step(done + 1, total)}</p>
    </div>
  );
}
