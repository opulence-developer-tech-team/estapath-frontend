import { cn } from "@/lib/utils";
import { SpinnerProps } from "@/types/shared";

// A small ring that turns while something loads (achurr's FastSpinner).
// Decorative: the text next to it says what is happening.
export default function Spinner({ className }: SpinnerProps) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent", className)}
    />
  );
}
