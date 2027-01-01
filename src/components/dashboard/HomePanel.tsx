"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import AttentionPanel from "@/components/dashboard/AttentionPanel";
import DashboardEmpty from "@/components/dashboard/DashboardEmpty";
import KeyNumbers from "@/components/dashboard/KeyNumbers";
import RecentBuyers from "@/components/dashboard/RecentBuyers";
import Checklist from "@/components/setup/Checklist";
import FormError from "@/components/shared/FormError";
import ButtonLink from "@/components/shared/ButtonLink";
import PageHeader from "@/components/shared/PageHeader";
import Fab from "@/components/shell/Fab";
import { DashboardSkeleton } from "@/components/shell/PageSkeletons";
import { ROUTES } from "@/constants/auth";
import { buyersContent } from "@/resources/buyers";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { DASHBOARD_API } from "@/constants/dashboard";
import { SETUP_API } from "@/constants/setup";
import { checklistContent } from "@/resources/checklist";
import { dashboardContent } from "@/resources/dashboard";
import { RootState } from "@/store/redux";
import { DashboardSummary, HomePanelProps } from "@/types/dashboard";
import { Setup, SetupAnswer } from "@/types/setup";
import { dayPart, hourInZone } from "@/utils/format";
import { HttpMethod, IconName, Role } from "@/utils/enum";

// Home (P3-UI B5): a greeting in the organisation's time, the key numbers,
// what needs attention and the newest buyers, from one request. Sales reps
// see only their own buyers and figures (the API scopes them).
// Doc 10 §8: the web server usually read the summary already (`initial`);
// it is shown for the first paint only and the browser doesn't read it
// again. `pending`: the server's answer is still on its way.
// Doc 19 §B: an Owner of a company that is still setting up also has the
// checklist: first on the page until a payment exists, then one line under
// "Needs attention". If it can't be read, Home is as it is without it.
export default function HomePanel({ initial, pending, now, openChecklist }: HomePanelProps) {
  const user = useSelector((state: RootState) => state.auth.user)!;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const isOwner = user.role === Role.OwnerAdmin;
  const timezone = organization?.timezone;
  const locale = organization?.locale;
  const { sendHttpRequest, error } = useHttp();
  const server = useServerData(initial);
  const [summary, setSummary] = useState<DashboardSummary | null>(server.first?.[0] ?? null);
  // "Now" for the first render is when the data was read (or the server
  // rendered), so the server's HTML and the browser agree (doc 10 §8.11).
  const [loadedAt, setLoadedAt] = useState(server.readAt ?? 0);
  const [part, setPart] = useState(() => dayPart(hourInZone(new Date(server.readAt ?? now ?? Date.now()), timezone)));
  const wantsSetup = isOwner && Boolean(organization?.settingUp) && (!user.checklistHidden || Boolean(openChecklist));
  const { sendHttpRequest: sendSetup } = useHttp();
  // undefined: not read yet.
  const [setup, setSetup] = useState<Setup | null | undefined>(server.first?.[1]?.setup ?? undefined);
  useClearOnHide(() => {
    setSummary(null);
    setSetup(undefined);
  });
  const readSetup = useCallback(
    () =>
      sendSetup({
        requestConfig: { url: SETUP_API, method: HttpMethod.Get },
        successRes: (res) => setSetup((res.data.data as SetupAnswer).setup),
        errorRes: () => {
          setSetup(null);
          return false;
        },
      }),
    [sendSetup]
  );
  const needsSetup = !pending && wantsSetup && setup === undefined;
  useEffect(() => {
    if (needsSetup) void readSetup();
  }, [needsSetup, readSetup]);

  useEffect(() => {
    if (pending || server.takeServer()) return;
    sendHttpRequest({
      requestConfig: { url: DASHBOARD_API.SUMMARY, method: HttpMethod.Get },
      successRes: (res) => {
        setSummary(res.data.data as DashboardSummary);
        setLoadedAt(Date.now());
        setPart(dayPart(hourInZone(new Date(), timezone)));
      },
    });
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendHttpRequest, pending, timezone]);

  const overdue = summary?.attention.overdueNextActions.count ?? 0;
  const today = summary?.attention.inspectionsToday.count ?? 0;
  const behind = summary?.attention.overdueInstalments.count ?? 0;
  const empty = summary !== null && summary.stageCounts.total === 0 && summary.inspectionsThisWeek === 0;

  const checklist = wantsSetup && setup && !setup.finished ? setup : null;
  const first = Boolean(checklist && checklist.firstPayment);
  // Nothing but the checklist to show, and its own button is the one to tap.
  const starting = first && empty;
  const ready = summary !== null && !needsSetup;
  const list = checklist && <Checklist key={String(first)} setup={checklist} asLine={!first} opened={openChecklist} onChanged={() => void readSetup()} />;

  // The server's answer is on its way: the greeting and the skeleton only.
  // React shows a streamed answer a moment after it arrives, so links here
  // would briefly be on the page twice.
  if (pending) {
    return (
      <div data-ui-m>
        <PageHeader title={dashboardContent.greeting(part, user.firstName)} />
        <DashboardSkeleton label={dashboardContent.loading} />
      </div>
    );
  }

  // UI-M: the main action is Add buyer, a FAB on phones and a header button from 640 px.
  return (
    <div data-ui-m>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={dashboardContent.greeting(part, user.firstName)} description={summary && !starting ? dashboardContent.summary(overdue, today, isOwner, behind) : undefined} />
        {!starting && (
          <ButtonLink href={ROUTES.BUYER_NEW} className="mb-6 hidden shrink-0 sm:inline-flex">
            {buyersContent.add}
          </ButtonLink>
        )}
      </div>
      <FormError message={error} />
      {!ready && !error && <DashboardSkeleton label={dashboardContent.loading} />}
      {ready && openChecklist && !checklist && <p className="mb-4 text-c14 text-c5b6b80">{checklistContent.finished}</p>}
      {ready && first && <div className="mb-6">{list}</div>}
      {ready && empty && !first && (
        <div className="flex flex-col gap-6">
          <DashboardEmpty isOwner={isOwner} />
          {list}
        </div>
      )}
      {ready && !empty && (
        <div className="flex flex-col gap-6">
          <KeyNumbers summary={summary} isOwner={isOwner} locale={locale} timezone={timezone} />
          <AttentionPanel summary={summary} isOwner={isOwner} locale={locale} timezone={timezone} />
          {!first && list}
          {summary.recentBuyers.length > 0 && (
            <RecentBuyers buyers={summary.recentBuyers} showAssignee={isOwner} locale={locale} timezone={timezone} now={loadedAt} />
          )}
        </div>
      )}
      {!starting && <Fab href={ROUTES.BUYER_NEW} label={buyersContent.add} icon={IconName.UserPlus} />}
    </div>
  );
}
