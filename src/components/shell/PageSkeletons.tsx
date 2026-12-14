import { Skeleton, SkeletonCard, SkeletonFrame, SkeletonText } from "@/components/shared/Skeleton";

// UI-M: each page's loading shapes follow the page's real layout.

const Row = () => (
  <div className="flex min-h-16 flex-col justify-center gap-2 px-4 py-3">
    <div className="flex items-center justify-between gap-4">
      <SkeletonText className="h-5 w-40" />
      <Skeleton className="h-6 w-24 rounded-full" />
    </div>
    <SkeletonText className="w-56" />
  </div>
);

const List = ({ rows }: { rows: number }) => (
  <div aria-hidden className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
    {Array.from({ length: rows }, (_, index) => (
      <Row key={index} />
    ))}
  </div>
);

export function DashboardSkeleton({ label }: { label: string }) {
  return (
    <SkeletonFrame label={label}>
      <div aria-hidden className="flex flex-col gap-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className={`flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card ${index === 2 ? "col-span-2 md:col-span-1" : ""}`}>
              <SkeletonText className="w-24" />
              <Skeleton className="h-8 w-20" />
              <SkeletonText className="w-32" />
            </div>
          ))}
        </div>
        <SkeletonCard lines={4} />
        <SkeletonCard lines={5} />
      </div>
    </SkeletonFrame>
  );
}

export function BuyerListSkeleton({ label }: { label: string }) {
  return (
    <SkeletonFrame label={label}>
      <div aria-hidden className="flex flex-col gap-4">
        <div className="flex gap-2 overflow-hidden">
          {["w-16", "w-24", "w-22", "w-30", "w-20"].map((width) => (
            <Skeleton key={width} className={`h-10 shrink-0 rounded-full ${width}`} />
          ))}
        </div>
        <List rows={8} />
      </div>
    </SkeletonFrame>
  );
}

export function BuyerPageSkeleton({ label }: { label: string }) {
  return (
    <SkeletonFrame label={label}>
      <div aria-hidden className="flex flex-col gap-4">
        <SkeletonText className="w-16" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <SkeletonText className="w-40" />
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-12 rounded-c12 sm:w-28" />
          ))}
        </div>
        <SkeletonCard lines={3} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={3} />
      </div>
    </SkeletonFrame>
  );
}

export function PaymentPageSkeleton({ label }: { label: string }) {
  return (
    <SkeletonFrame label={label}>
      <div aria-hidden className="flex flex-col gap-4">
        <SkeletonText className="w-32" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <SkeletonText className="w-48" />
        </div>
        <SkeletonCard lines={3} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4">
              <SkeletonText className="w-16" />
              <SkeletonText className="h-5 w-24" />
            </div>
          ))}
        </div>
        <SkeletonCard lines={4} />
      </div>
    </SkeletonFrame>
  );
}

// Doc 10 §8: the frame's own placeholder, while the web server reads the
// session (milliseconds; seen only if the API is slow).
export function PageSkeleton({ label }: { label: string }) {
  return (
    <SkeletonFrame label={label}>
      <div aria-hidden className="flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={4} />
      </div>
    </SkeletonFrame>
  );
}
