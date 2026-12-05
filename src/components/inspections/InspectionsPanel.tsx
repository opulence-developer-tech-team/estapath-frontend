"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import InspectionStatusBadge from "@/components/inspections/InspectionStatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { INSPECTION_API, UPCOMING_LOOKBACK_MS } from "@/constants/inspection";
import { INSPECTION_TYPE_LABELS, inspectionsContent } from "@/resources/inspections";
import { RootState } from "@/store/redux";
import { PublicInspection } from "@/types/inspection";
import { formatInZone, toZonedInput } from "@/utils/format";
import { HttpMethod, InspectionStatus, Role } from "@/utils/enum";

const DAY_MS = 24 * 60 * 60 * 1000;

// The calendar day of a moment in the company's time zone: "2026-12-05".
const dayIn = (iso: string, timezone: string) => toZonedInput(iso, timezone).slice(0, 10);

// /inspections: booked visits and tours, soonest first, under Still to
// close (time passed), Today, Tomorrow and Later in the company's time
// zone. Each row opens the buyer. Sales reps see their own buyers'.
export default function InspectionsPanel() {
  const role = useSelector((state: RootState) => state.auth.user?.role);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, error } = useHttp();
  const [page, setPage] = useState<{ inspections: PublicInspection[]; loadedAt: number } | null>(null);

  useEffect(() => {
    const startedAt = Date.now();
    sendHttpRequest({
      requestConfig: {
        url: INSPECTION_API.INSPECTIONS,
        method: HttpMethod.Get,
        params: { status: InspectionStatus.Scheduled, from: new Date(startedAt - UPCOMING_LOOKBACK_MS).toISOString(), limit: 100 },
      },
      successRes: (res) => setPage({ inspections: res.data.data.inspections as PublicInspection[], loadedAt: startedAt }),
    });
  }, [sendHttpRequest]);

  const groups: { title: string; items: PublicInspection[] }[] = [];
  if (page) {
    const today = dayIn(new Date(page.loadedAt).toISOString(), timezone);
    const tomorrow = dayIn(new Date(page.loadedAt + DAY_MS).toISOString(), timezone);
    const buckets = new Map<string, PublicInspection[]>([
      [inspectionsContent.earlier, []],
      [inspectionsContent.today, []],
      [inspectionsContent.tomorrow, []],
      [inspectionsContent.later, []],
    ]);
    for (const inspection of page.inspections) {
      const day = dayIn(inspection.scheduledAt, timezone);
      const passed = new Date(inspection.scheduledAt).getTime() < page.loadedAt;
      const key = passed ? inspectionsContent.earlier : day === today ? inspectionsContent.today : day === tomorrow ? inspectionsContent.tomorrow : inspectionsContent.later;
      buckets.get(key)!.push(inspection);
    }
    for (const [title, items] of buckets) if (items.length) groups.push({ title, items });
  }

  return (
    <>
      <PageHeader title={inspectionsContent.title} description={role === Role.OwnerAdmin ? inspectionsContent.ownerDescription : inspectionsContent.repDescription} />
      <FormError message={error} />
      {!page && !error && <LoadingState message={inspectionsContent.loading} />}
      {page && groups.length === 0 && <EmptyState message={inspectionsContent.empty} />}
      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <section key={group.title} aria-labelledby={`inspections-${group.title}`} className="flex flex-col gap-2">
            <h2 id={`inspections-${group.title}`} className="text-c16 font-inter-700 text-c0f172a">
              {group.title} <span className="tabular-nums text-c5b6b80">{group.items.length}</span>
            </h2>
            <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              <ul aria-label={group.title} className="divide-y divide-cf1f5f9">
                {group.items.map((inspection) => (
                  <li key={inspection.id}>
                    <Link
                      href={buyerPage(inspection.buyer.id)}
                      className="flex min-h-16 flex-col gap-1 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec md:grid md:grid-cols-[10rem_minmax(0,1.4fr)_minmax(0,1.6fr)_7rem] md:items-center md:gap-4"
                    >
                      <span className="flex items-center justify-between gap-3 md:block">
                        <span className="text-c14 font-inter-600 tabular-nums text-c0f172a">{formatInZone(inspection.scheduledAt, timezone, organization?.locale)}</span>
                        <span className="shrink-0 md:hidden">
                          <InspectionStatusBadge status={inspection.status} />
                        </span>
                      </span>
                      <span className="truncate text-c16 font-inter-700 text-c0f172a">{inspection.buyer.name}</span>
                      <span className="truncate text-c14 text-c334155">
                        {INSPECTION_TYPE_LABELS[inspection.type]} · {[inspection.estate.name, inspection.unit?.label].filter(Boolean).join(" · ")}
                        {inspection.handledBy && role === Role.OwnerAdmin && ` · ${inspection.handledBy.name}`}
                      </span>
                      <span className="hidden md:block">
                        <InspectionStatusBadge status={inspection.status} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
