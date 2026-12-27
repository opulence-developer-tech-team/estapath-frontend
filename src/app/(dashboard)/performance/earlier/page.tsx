import type { Metadata } from "next";
import { Suspense } from "react";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import BaselineScreen from "@/components/metrics/BaselineScreen";
import LoadingState from "@/components/shared/LoadingState";
import { metricFilters, monthFrom, METRICS_QUERY, sectionFrom } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { SearchParams, firstOf } from "@/utils/searchParams";
import { LoadingShape, PerformanceSection } from "@/utils/enum";

export const metadata: Metadata = { title: "Figures from before Estapath" };

interface PageProps {
  searchParams: Promise<SearchParams>;
}

// Typed once or twice in a company's life, so it is read in the browser.
export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<LoadingState message={metricsContent.earlierLoading} shape={LoadingShape.Detail} />}>
      <Earlier searchParams={searchParams} />
    </Suspense>
  );
}

async function Earlier({ searchParams }: PageProps) {
  const read = firstOf(await searchParams);
  return (
    <OwnerOnly>
      <BaselineScreen month={monthFrom(read(METRICS_QUERY.MONTH))} section={sectionFrom(read(METRICS_QUERY.SECTION), Object.values(PerformanceSection))} filters={metricFilters(read)} />
    </OwnerOnly>
  );
}
