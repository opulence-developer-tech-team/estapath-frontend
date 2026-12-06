"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import AttentionPanel from "@/components/dashboard/AttentionPanel";
import DashboardEmpty from "@/components/dashboard/DashboardEmpty";
import KeyNumbers from "@/components/dashboard/KeyNumbers";
import RecentBuyers from "@/components/dashboard/RecentBuyers";
import FormError from "@/components/shared/FormError";
import ButtonLink from "@/components/shared/ButtonLink";
import PageHeader from "@/components/shared/PageHeader";
import Fab from "@/components/shell/Fab";
import { DashboardSkeleton } from "@/components/shell/PageSkeletons";
import { ROUTES } from "@/constants/auth";
import { buyersContent } from "@/resources/buyers";
import { useHttp } from "@/hooks/useHttp";
import { DASHBOARD_API, GREETING_HOURS } from "@/constants/dashboard";
import { dashboardContent } from "@/resources/dashboard";
import { RootState } from "@/store/redux";
import { DashboardSummary } from "@/types/dashboard";
import { hourInZone } from "@/utils/format";
import { DayPart, HttpMethod, IconName, Role } from "@/utils/enum";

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

  // UI-M: the main action is Add buyer, a FAB on phones and a header button from 640 px.
  return (
    <div data-ui-m>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={dashboardContent.greeting(part, user.firstName)} description={summary ? dashboardContent.summary(overdue, today, isOwner, behind) : undefined} />
        <ButtonLink href={ROUTES.BUYER_NEW} className="mb-6 hidden shrink-0 sm:inline-flex">
          {buyersContent.add}
        </ButtonLink>
      </div>
      <FormError message={error} />
      {!summary && !error && <DashboardSkeleton label={dashboardContent.loading} />}
      {empty && <DashboardEmpty isOwner={isOwner} />}
      {summary && !empty && (
        <div className="flex flex-col gap-6">
          <KeyNumbers summary={summary} isOwner={isOwner} locale={locale} timezone={timezone} />
          <AttentionPanel summary={summary} isOwner={isOwner} locale={locale} timezone={timezone} />
          {summary.recentBuyers.length > 0 && (
            <RecentBuyers buyers={summary.recentBuyers} showAssignee={isOwner} locale={locale} timezone={timezone} now={loadedAt} />
          )}
        </div>
      )}
      <Fab href={ROUTES.BUYER_NEW} label={buyersContent.add} icon={IconName.UserPlus} />
    </div>
  );
}
