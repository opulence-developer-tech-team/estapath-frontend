"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import AiSection from "@/components/metrics/AiSection";
import CollectionsSection from "@/components/metrics/CollectionsSection";
import PeriodPicker from "@/components/metrics/PeriodPicker";
import RepsSection from "@/components/metrics/RepsSection";
import SalesSection from "@/components/metrics/SalesSection";
import SectionTabs from "@/components/metrics/SectionTabs";
import SourcesSection from "@/components/metrics/SourcesSection";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useIsOwner } from "@/hooks/usePermission";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { NO_REP, performancePage, sectionPath } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { AiMetrics, CollectionsMetrics, PerformanceScreenProps, RepsMetrics, SalesMetrics, SectionData, SourcesMetrics } from "@/types/metrics";
import { HttpMethod, LoadingShape, PerformanceSection } from "@/utils/enum";

const SECTIONS = { owner: [PerformanceSection.Sales, PerformanceSection.Collections, PerformanceSection.Reps, PerformanceSection.Sources, PerformanceSection.Ai], rep: [PerformanceSection.Sales, PerformanceSection.Collections] };

// /performance (16 §11): the Owner's figures for any dates; the same page is
// a rep's "My figures", with only their own. Each section is its own request.
// Doc 10 §8 design C: `initial` is the web server's read, for the first paint.
export default function PerformanceScreen({ section, filters, initial, pending }: PerformanceScreenProps) {
  const isOwner = useIsOwner();
  const { sendHttpRequest, error } = useHttp();
  const server = useServerData(initial);
  const [data, setData] = useState<SectionData | null>(server.first?.[0] ?? null);
  const path = sectionPath(section, filters);
  useClearOnHide(() => setData(null));

  useEffect(() => {
    if (pending || server.takeServer()) return;
    sendHttpRequest({ requestConfig: { url: path, method: HttpMethod.Get }, successRes: (res) => setData(res.data.data as SectionData) });
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendHttpRequest, pending, path]);

  const person = data?.period.person;
  const whose = filters.person === NO_REP ? metricsContent.noRep : person && (person.hasAccess ? metricsContent.person : metricsContent.personNoAccess)(person.name);
  return (
    <div data-ui-m className="flex flex-col gap-6 [&>header]:mb-0">
      <PageHeader title={isOwner ? metricsContent.title : metricsContent.titleRep} />
      <SectionTabs sections={isOwner ? SECTIONS.owner : SECTIONS.rep} section={section} filters={filters} />
      <PeriodPicker key={data ? `${data.period.from}|${data.period.to}` : "waiting"} section={section} filters={filters} period={data?.period} />
      {isOwner && whose && (
        <p className="flex flex-wrap items-center gap-x-4 text-c16 text-c0f172a">
          {whose}
          <Link href={performancePage(section, { ...filters, person: undefined })} className="inline-flex min-h-12 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
            {metricsContent.everyone}
          </Link>
        </p>
      )}
      {!data ? (
        error ? <FormError message={error} /> : <LoadingState message={metricsContent.loading} shape={LoadingShape.Detail} />
      ) : section === PerformanceSection.Collections ? (
        <CollectionsSection data={data as CollectionsMetrics} filters={filters} />
      ) : section === PerformanceSection.Reps ? (
        <RepsSection data={data as RepsMetrics} filters={filters} />
      ) : section === PerformanceSection.Sources ? (
        <SourcesSection data={data as SourcesMetrics} />
      ) : section === PerformanceSection.Ai ? (
        <AiSection data={data as AiMetrics} filters={filters} />
      ) : (
        <SalesSection data={data as SalesMetrics} filters={filters} />
      )}
    </div>
  );
}
