"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import DailyRow from "@/components/today/DailyRow";
import PersonPicker from "@/components/today/PersonPicker";
import TeamLines from "@/components/today/TeamLines";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { useWindowFocus } from "@/hooks/useWindowFocus";
import { ROUTES } from "@/constants/auth";
import { DAY_CHECK_MS, TODAY_QUERY, repFrom, rowButtonId, todayListPath } from "@/constants/today";
import { dashboardContent } from "@/resources/dashboard";
import { buyersContent } from "@/resources/buyers";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { ServerScreenProps } from "@/types/serverData";
import { DailyList, DailyRowData } from "@/types/today";
import { dayPart, formatLongDay, hourInZone, todayInZone } from "@/utils/format";
import { ButtonVariant, HttpMethod, LoadingShape, Role } from "@/utils/enum";

const CARD = "overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card";

// /today (15 §12): a rep's home. Who needs something, most urgent first,
// worked out by the API from the records on every read. An Owner/Admin sees
// their own list and the buyers nobody has, or anyone's list by name.
// Doc 10 §8 design C: `initial` is the web server's read, for the first
// paint only; `pending`: its answer is still on the way.
export default function TodayScreen({ initial, pending, now }: ServerScreenProps<[DailyList]>) {
  const repId = repFrom(useSearchParams().get(TODAY_QUERY.REP));
  const { user, organization } = useSelector((state: RootState) => state.auth);
  const isOwner = user?.role === Role.OwnerAdmin;
  const { timezone, locale } = organization ?? {};
  const { sendHttpRequest, isLoading, error } = useHttp();
  const server = useServerData(initial);
  const [list, setList] = useState<DailyList | null>(server.first?.[0] ?? null);
  const [readAt, setReadAt] = useState(server.readAt ?? 0);
  const [part, setPart] = useState(() => dayPart(hourInZone(new Date(server.readAt ?? now ?? Date.now()), timezone)));
  const latest = useRef(0);
  // The row open in its place: the first one by itself, then the next as each
  // is cleared; null while the person has closed it.
  const [openId, setOpenId] = useState<string | null | undefined>(undefined);
  const [cleared, setCleared] = useState(0);
  const snackbar = useSnackbar();
  useClearOnHide(() => setList(null));

  const load = useCallback(
    (after?: string) => {
      const request = ++latest.current;
      return sendHttpRequest({
        requestConfig: { url: todayListPath(repId), method: HttpMethod.Get, ...(after && { params: { after } }) },
        successRes: (res) => {
          if (request !== latest.current) return;
          const next = res.data.data as DailyList;
          // A later page adds its rows; the sections below come with the first.
          setList((current) => (after && current ? { ...next, rows: [...current.rows, ...next.rows], laterToday: current.laterToday, noNextStep: current.noNextStep } : next));
          setReadAt(Date.now());
          setPart(dayPart(hourInZone(new Date(), timezone)));
        },
      });
    },
    [sendHttpRequest, repId, timezone]
  );

  useEffect(() => {
    if (pending || server.takeServer()) return;
    load();
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, pending]);

  // Shown again, or left open past midnight: worked out afresh (15 §2.4).
  useWindowFocus(useCallback(() => void (!pending && load()), [load, pending]));
  const day = list?.today;
  useEffect(() => {
    if (!day || !timezone) return;
    const timer = window.setInterval(() => todayInZone(timezone) !== day && load(), DAY_CHECK_MS);
    return () => window.clearInterval(timer);
  }, [day, timezone, load]);

  const firstId = list?.rows[0]?.buyer.id;
  const listed = Boolean(openId && list && [...list.rows, ...list.laterToday, ...list.noNextStep.rows].some((row) => row.buyer.id === openId));
  const shownId = openId === null ? null : listed ? openId : firstId;
  const toggle = (id: string) => setOpenId(shownId === id ? null : id);

  // The row goes at once and the next one opens; the list is worked out again
  // behind it, and brings the buyer back if they have another reason.
  const clear = (id: string, message: string) => {
    if (message) snackbar.show({ message });
    const rows = list?.rows ?? [];
    const at = rows.findIndex((row) => row.buyer.id === id);
    const next = at >= 0 ? (rows[at + 1] ?? rows[at - 1])?.buyer.id : undefined;
    if (message) setCleared((count) => count + 1);
    setList((current) =>
      current && {
        ...current,
        total: at >= 0 ? current.total - 1 : current.total,
        rows: current.rows.filter((row) => row.buyer.id !== id),
        laterToday: current.laterToday.filter((row) => row.buyer.id !== id),
        noNextStep: { count: current.noNextStep.count - (current.noNextStep.rows.some((row) => row.buyer.id === id) ? 1 : 0), rows: current.noNextStep.rows.filter((row) => row.buyer.id !== id) },
      }
    );
    setOpenId(next);
    if (next) window.requestAnimationFrame(() => document.getElementById(rowButtonId(next))?.focus());
    load();
  };

  if (!user) return null;
  const title = !isOwner ? dashboardContent.greeting(part, user.firstName) : list?.person ? todayContent.listOf(list.person.name) : todayContent.ownList;
  const header = <PageHeader title={title} description={list ? todayContent.toDo(formatLongDay(list.today, locale), list.total) : undefined} />;
  if (pending || !list) {
    return (
      <div data-ui-m>
        {header}
        {error ? (
          <FormError message={error} />
        ) : (
          <LoadingState message={todayContent.loading} shape={LoadingShape.List} />
        )}
      </div>
    );
  }

  const rows = (items: DailyRowData[]) => items.map((row) => (
    <DailyRow
      key={row.buyer.id}
      row={row}
      locale={locale}
      now={readAt}
      open={shownId === row.buyer.id}
      onToggle={() => toggle(row.buyer.id)}
      team={list.team}
      onCleared={(message) => clear(row.buyer.id, message)}
      onRefresh={() => load()}
    />
  ));
  const { noNextStep, laterToday } = list;
  const firstDay = list.buyers === 0 && list.total === 0;

  return (
    <div data-ui-m className="flex flex-col gap-6">
      <div className="[&>header]:mb-0">
        {header}
        {list.total > 0 && <p className="mt-1 text-c14 text-c5b6b80">{todayContent.counts(list.counts)}</p>}
      </div>
      {list.team && <PersonPicker team={list.team} repId={repId} />}
      <FormError message={error} />
      {list.team && !list.person && <TeamLines team={list.team} locale={locale} />}

      {list.total === 0 && (
        <section className="flex flex-col items-start gap-3 rounded-c12 border border-dashed border-c7c8ba1 bg-cffffff p-6">
          <h2 className="text-c18 font-inter-700 text-c0f172a">{firstDay ? todayContent.firstDayTitle : cleared > 0 ? todayContent.clearedTitle : todayContent.emptyTitle}</h2>
          <p className="text-c16 text-c5b6b80">
            {firstDay ? (isOwner ? todayContent.firstDayOwner : todayContent.firstDay) : noNextStep.count > 0 ? todayContent.emptyWithSteps(noNextStep.count) : todayContent.empty}
          </p>
          {!firstDay && cleared > 0 && <p className="text-c14 text-c5b6b80">{todayContent.cleared(cleared)}</p>}
          {firstDay && <ButtonLink href={ROUTES.BUYER_NEW}>{buyersContent.add}</ButtonLink>}
        </section>
      )}
      {list.rows.length > 0 && (
        <div className="flex flex-col gap-3">
          <ul aria-label={todayContent.listLabel} className={`divide-y divide-cf1f5f9 ${CARD}`}>
            {rows(list.rows)}
          </ul>
          {list.nextCursor && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-c14 text-c5b6b80">{todayContent.showing(list.rows.length, list.total)}</p>
              <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={() => load(list.nextCursor!)}>
                {todayContent.more}
              </Button>
            </div>
          )}
        </div>
      )}

      {laterToday.length > 0 && (
        <section aria-labelledby="later-today" className={CARD}>
          <div className="border-b border-cf1f5f9 px-4 py-3">
            <h2 id="later-today" className="text-c16 font-inter-700 text-c0f172a">
              {todayContent.laterToday}
            </h2>
            <p className="mt-0.5 text-body-s text-c5b6b80">{todayContent.laterTodayHint}</p>
          </div>
          <ul className="divide-y divide-cf1f5f9">{rows(laterToday)}</ul>
        </section>
      )}
      {noNextStep.count > 0 && (
        <section aria-labelledby="no-next-step" className={CARD}>
          <div className="border-b border-cf1f5f9 px-4 py-3">
            <h2 id="no-next-step" className="text-c16 font-inter-700 text-c0f172a">
              {todayContent.noNextStep}
            </h2>
            <p className="mt-0.5 text-body-s text-c5b6b80">{todayContent.noNextStepHint}</p>
            <p className="mt-0.5 text-body-s text-c334155">{todayContent.noNextStepShowing(noNextStep.rows.length, noNextStep.count)}</p>
          </div>
          <ul className="divide-y divide-cf1f5f9">{rows(noNextStep.rows)}</ul>
        </section>
      )}
    </div>
  );
}
