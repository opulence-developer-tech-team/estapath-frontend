import type { Metadata } from "next";
import { Suspense } from "react";
import PerformanceScreen from "@/components/metrics/PerformanceScreen";
import { readOnServer } from "@/lib/serverApi";
import { metricFilters, METRICS_QUERY, sectionFrom, sectionPath } from "@/constants/metrics";
import { SearchParams, firstOf } from "@/utils/searchParams";
import { PerformanceScreenProps, SectionData } from "@/types/metrics";
import { PerformanceSection } from "@/utils/enum";

export const metadata: Metadata = { title: "Performance" };

interface PageProps {
  searchParams: Promise<SearchParams>;
}

// Doc 10 §8 design C: the section's figures are worked out while the page is
// on its way and streamed in with it. If the server can't read them,
// PerformanceScreen reads them in the browser.
export default async function Page({ searchParams }: PageProps) {
  const read = firstOf(await searchParams);
  const section = sectionFrom(read(METRICS_QUERY.SECTION), Object.values(PerformanceSection));
  const filters = metricFilters(read);
  // A new section or new dates start with their own loading shapes.
  return (
    <Suspense key={sectionPath(section, filters)} fallback={<PerformanceScreen section={section} filters={filters} pending />}>
      <ServerPerformance section={section} filters={filters} />
    </Suspense>
  );
}

async function ServerPerformance({ section, filters }: Pick<PerformanceScreenProps, "section" | "filters">) {
  const initial = await readOnServer<[SectionData]>("performance", [sectionPath(section, filters)]);
  // Keyed by the read (see the dashboard page).
  return <PerformanceScreen key={initial?.token} section={section} filters={filters} initial={initial} />;
}
