import { cn } from "@/lib/utils";
import { SkeletonFrameProps, SkeletonProps } from "@/types/shared";

// UI-M loading placeholders: grey shapes where the content will be, so the
// page doesn't jump when it arrives. They pulse gently; not at all when the
// device asks for reduced motion.
export function Skeleton({ className }: SkeletonProps) {
  return <span aria-hidden className={cn("ui-skeleton block bg-ce2e8f0 motion-safe:animate-pulse", className)} />;
}

// A line of text: as tall as the text's line, a little shorter than a full line.
export function SkeletonText({ className }: SkeletonProps) {
  return <Skeleton className={cn("ui-text-line rounded-full", className)} />;
}

// Wraps a page's shapes: one status message for screen readers (the shapes
// themselves are hidden from them).
export function SkeletonFrame({ label, children }: SkeletonFrameProps) {
  return (
    <div role="status" aria-busy="true" data-testid="skeleton">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

// A card with a title and a few lines, the shape of most cards on these pages.
export function SkeletonCard({ lines = 3, className }: SkeletonProps & { lines?: number }) {
  return (
    <div aria-hidden className={cn("flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-6 shadow-card", className)}>
      <Skeleton className="h-6 w-40" />
      {Array.from({ length: lines }, (_, index) => (
        <SkeletonText key={index} className={index % 2 ? "w-1/2" : "w-5/6"} />
      ))}
    </div>
  );
}
