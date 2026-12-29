"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import InspectionStatusBadge from "@/components/inspections/InspectionStatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { INSPECTION_API, UPCOMING_LOOKBACK_MS } from "@/constants/inspection";
import { GROUP_DAYS_API, GROUP_DAYS_PAGE, groupDayPage } from "@/constants/groupDay";
import { inspectionsPageContent } from "@/resources/inspectionsPage";
import { INSPECTION_TYPE_LABELS } from "@/resources/inspectionsCard";
import { RootState } from "@/store/redux";
import { GroupDay, GroupDaysData } from "@/types/groupDay";
import { PublicInspection } from "@/types/inspection";
import { formatInZone, toZonedInput } from "@/utils/format";
import { HttpMethod, InspectionStatus, Role } from "@/utils/enum";
import { InspectionDayStatus } from "@/utils/paperEnum";

const DAY_MS = 24 * 60 * 60 * 1000;

// The calendar day of a moment in the company's time zone: "2026-12-05".
const dayIn = (iso: string, timezone: string) => toZonedInput(iso, timezone).slice(0, 10);

// /inspections: booked visits and tours, soonest first, under Still to
// close (time passed), Today, Tomorrow and Later in the company's time
// zone. Each row opens the buyer. Sales reps see their own buyers'. Group days
// stand above the list, and their buyers are on the day, not in it (17 §C1).
export default function InspectionsPanel() {
  const role = useSelector((state: RootState) => state.auth.user?.role);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, error } = useHttp();
  const { sendHttpRequest: sendDaysRequest, error: daysError } = useHttp();
  const [days, setDays] = useState<GroupDay[]>([]);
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
    sendDaysRequest({
      requestConfig: { url: GROUP_DAYS_API, method: HttpMethod.Get },
      successRes: (res) => setDays((res.data.data as GroupDaysData).days.filter((day) => day.status === InspectionDayStatus.Open)),
    });
  }, [sendHttpRequest, sendDaysRequest]);

  const groups: { title: string; items: PublicInspection[] }[] = [];
  if (page) {
    const today = dayIn(new Date(page.loadedAt).toISOString(), timezone);
    const tomorrow = dayIn(new Date(page.loadedAt + DAY_MS).toISOString(), timezone);
    const buckets = new Map<string, PublicInspection[]>([
      [inspectionsPageContent.earlier, []],
      [inspectionsPageContent.today, []],
      [inspectionsPageContent.tomorrow, []],
      [inspectionsPageContent.later, []],
    ]);
    for (const inspection of page.inspections) {
      const day = dayIn(inspection.scheduledAt, timezone);
      const passed = new Date(inspection.scheduledAt).getTime() < page.loadedAt;
      const key = passed ? inspectionsPageContent.earlier : day === today ? inspectionsPageContent.today : day === tomorrow ? inspectionsPageContent.tomorrow : inspectionsPageContent.later;
      buckets.get(key)!.push(inspection);
    }
    for (const [title, items] of buckets) if (items.length) groups.push({ title, items });
  }

  return (
    <>
      <PageHeader title={inspectionsPageContent.title} description={role === Role.OwnerAdmin ? inspectionsPageContent.ownerDescription : inspectionsPageContent.repDescription} />
      <section aria-labelledby="group-days" className="mb-6 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
        <h2 id="group-days">
          <Link href={GROUP_DAYS_PAGE} className="flex min-h-12 items-center px-4 text-c16 font-inter-700 text-c1a5c48 underline underline-offset-4">
            {inspectionsPageContent.groupDays}
          </Link>
        </h2>
        {!days.length && <p className="px-4 pb-3 text-c14 text-c5b6b80">{inspectionsPageContent.noGroupDays}</p>}
        {days.map((day) => (
          <Link key={day.id} href={groupDayPage(day.id)} className="flex min-h-16 flex-col justify-center gap-1 border-t border-cf1f5f9 px-4 py-3 hover:bg-cf8fafc">
            <span className="text-c16 font-inter-700 wrap-break-word text-c0f172a">{day.estate.name}</span>
            <span className="text-c14 tabular-nums text-c334155">
              {formatInZone(day.startsAt, day.timezone, organization?.locale)} · {inspectionsPageContent.dayLine(day.seatsTaken)}
            </span>
          </Link>
        ))}
      </section>
      <FormError message={error ?? daysError} />
      {!page && !error && <LoadingState message={inspectionsPageContent.loading} />}
      {page && groups.length === 0 && <EmptyState message={inspectionsPageContent.empty} />}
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
