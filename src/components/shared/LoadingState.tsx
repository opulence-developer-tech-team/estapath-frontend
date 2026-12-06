import { Skeleton, SkeletonCard, SkeletonFrame, SkeletonText } from "@/components/shared/Skeleton";
import { LoadingStateProps } from "@/types/shared";
import { LoadingShape } from "@/utils/enum";

const Rows = ({ count }: { count: number }) => (
  <div aria-hidden className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="flex min-h-16 flex-col justify-center gap-2 px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <SkeletonText className="h-5 w-40" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <SkeletonText className="w-56" />
      </div>
    ))}
  </div>
);

const Field = () => (
  <div className="flex flex-col gap-2">
    <SkeletonText className="w-28" />
    <Skeleton className="h-12 w-full rounded-c12" />
  </div>
);

// UI-M E: while a list, page or form loads, the shape of what is coming
// (Material 3 skeleton), not a spinner: nothing jumps when it arrives. The
// message is what a screen reader hears.
export default function LoadingState({ message, shape = LoadingShape.List }: LoadingStateProps) {
  return (
    <SkeletonFrame label={message}>
      {shape === LoadingShape.List && <Rows count={5} />}
      {shape === LoadingShape.Card && <SkeletonCard lines={3} />}
      {shape === LoadingShape.Detail && (
        <div aria-hidden className="flex flex-col gap-4">
          <Skeleton className="h-8 w-56" />
          <SkeletonText className="w-72" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-20 rounded-c12" />
            ))}
          </div>
          <SkeletonCard lines={4} />
        </div>
      )}
      {shape === LoadingShape.Form && (
        <div aria-hidden className="flex flex-col gap-6 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
          <Field />
          <Field />
          <Field />
          <Skeleton className="h-12 w-40 rounded-c12" />
        </div>
      )}
    </SkeletonFrame>
  );
}
