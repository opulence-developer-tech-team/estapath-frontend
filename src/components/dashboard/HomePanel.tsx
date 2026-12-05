"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import AttentionPanel from "@/components/dashboard/AttentionPanel";
import DashboardEmpty from "@/components/dashboard/DashboardEmpty";
import KeyNumbers from "@/components/dashboard/KeyNumbers";
import RecentBuyers from "@/components/dashboard/RecentBuyers";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { DASHBOARD_API, GREETING_HOURS } from "@/constants/dashboard";
import { dashboardContent } from "@/resources/dashboard";
import { RootState } from "@/store/redux";
import { DashboardSummary } from "@/types/dashboard";
import { hourInZone } from "@/utils/format";
import { DayPart, HttpMethod, Role } from "@/utils/enum";

const dayPart = (hour: number) => (hour < GREETING_HOURS.afternoon ? DayPart.Morning : hour < GREETING_HOURS.evening ? DayPart.Afternoon : DayPart.Evening);

// Home (P3-UI B5): a greeting in the organisation's time, the key numbers,
// what needs attention and the newest buyers, from one request. Sales reps
// see only their own buyers and figures (the API scopes them).
export default function HomePanel() {
  const user = useSelector((state: RootState) => state.auth.user)!;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const isOwner = user.role === Role.OwnerAdmin;
  const timezone = organization?.timezone;
  const locale = organization?.locale;
  const { sendHttpRequest, error } = useHttp();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [part] = useState(() => dayPart(hourInZone(new Date(), timezone)));

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: DASHBOARD_API.SUMMARY, method: HttpMethod.Get },
      successRes: (res) => {
        setSummary(res.data.data as DashboardSummary);
        setLoadedAt(Date.now());
      },
    });
  }, [sendHttpRequest]);

  const overdue = summary?.attention.overdueNextActions.count ?? 0;
  const today = summary?.attention.inspectionsToday.count ?? 0;
  const behind = summary?.attention.overdueInstalments.count ?? 0;
  const empty = summary !== null && summary.stageCounts.total === 0 && summary.inspectionsThisWeek === 0;

  return (
    <>
      <PageHeader title={dashboardContent.greeting(part, user.firstName)} description={summary ? dashboardContent.summary(overdue, today, isOwner, behind) : undefined} />
      <FormError message={error} />
      {!summary && !error && <LoadingState message={dashboardContent.loading} />}
      {empty && <DashboardEmpty isOwner={isOwner} />}
      {summary && !empty && (
        <div className="flex flex-col gap-6">
          <KeyNumbers summary={summary} locale={locale} timezone={timezone} />
          <AttentionPanel summary={summary} isOwner={isOwner} locale={locale} timezone={timezone} />
          {summary.recentBuyers.length > 0 && (
            <RecentBuyers buyers={summary.recentBuyers} showAssignee={isOwner} locale={locale} timezone={timezone} now={loadedAt} />
          )}
        </div>
      )}
    </>
  );
}
