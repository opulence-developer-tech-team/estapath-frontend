import type { Metadata } from "next";
import { Suspense } from "react";
import MetricList from "@/components/metrics/MetricList";
import { readOnServer } from "@/lib/serverApi";
import { metricFilters, metricFrom, METRICS_QUERY, rowsPath } from "@/constants/metrics";
import { SearchParams, firstOf } from "@/utils/searchParams";
import { MetricListProps, MetricRows } from "@/types/metrics";

export const metadata: Metadata = { title: "Behind a figure" };

interface PageProps {
  searchParams: Promise<SearchParams>;
}

// The records behind one figure, read with the page (doc 10 §8 design C).
export default async function Page({ searchParams }: PageProps) {
  const read = firstOf(await searchParams);
  const metric = metricFrom(read(METRICS_QUERY.METRIC));
  const filters = metricFilters(read);
  if (!metric) return <MetricList filters={filters} />;
  return (
    <Suspense key={rowsPath(metric, filters)} fallback={<MetricList metric={metric} filters={filters} pending />}>
      <ServerList metric={metric} filters={filters} />
    </Suspense>
  );
}

async function ServerList({ metric, filters }: Required<Pick<MetricListProps, "metric" | "filters">>) {
  const initial = await readOnServer<[MetricRows]>("metric-list", [rowsPath(metric, filters)]);
  return <MetricList key={initial?.token} metric={metric} filters={filters} initial={initial} />;
}
