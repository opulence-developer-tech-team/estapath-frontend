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
import ReceiptWarnings from "@/components/issuedReceipts/LazyReceiptWarnings";
import PersonPicker from "@/components/today/PersonPicker";
import SentSheet from "@/components/today/SentSheet";
import TeamLines from "@/components/today/TeamLines";
import LazyTour from "@/components/today/LazyTour";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useKeptAnswers } from "@/hooks/useKeptAnswers";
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
import { DailyList, DailyRowData, SentQuestion } from "@/types/today";
import { openMessages } from "@/lib/openMessages";
import { messageContent } from "@/resources/messages";
import { leavesFollowUp } from "@/utils/message";
import { dayPart, formatInZone, formatLongDay, hourInZone, todayInZone } from "@/utils/format";
import { ButtonVariant, DailyAction, HttpMethod, LoadingShape, Role } from "@/utils/enum";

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
  const userId = user?.id;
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
  // "Did you send it?": the one being asked, and those answered on this page
  // (a list read before the answer may still hold them).
  const [asked, setAsked] = useState<SentQuestion | null>(null);
  const [answered, setAnswered] = useState<string[]>([]);
  const [kept, setKept] = useState<SentQuestion[] | null>(null);
  const readKept = useCallback(() => setKept(userId ? openMessages.of(userId).filter((row) => !row.answered) : []), [userId]);
  // The phone's own copies are known only in the browser, after the first
  // paint; the list itself may have come with the page.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(readKept, [readKept]);

  // How many rows are on the page now: reading the list again brings back as
  // many, so a person further down keeps their place.
  const shown = useRef(0);
  useEffect(() => {
    shown.current = list?.rows.length ?? 0;
  }, [list]);
  const load = useCallback(
    (after?: string) => {
      const request = ++latest.current;
      const wanted = shown.current;
      // Each page goes on from its answer, so "Try again" goes on too.
      const read = (cursor: string | undefined, before: DailyList | null): Promise<void> =>
        sendHttpRequest({
          requestConfig: { url: todayListPath(repId), method: HttpMethod.Get, ...(cursor && { params: { after: cursor } }) },
          successRes: (res) => {
            if (request !== latest.current) return;
            const page = res.data.data as DailyList;
            const next = before ? { ...before, rows: [...before.rows, ...page.rows], nextCursor: page.nextCursor } : page;
            if (!after && next.nextCursor && next.rows.length < wanted) return void read(next.nextCursor, next);
            // A later page adds its rows; the sections below come with the first.
            setList((current) => (after && current ? { ...current, total: next.total, counts: next.counts, rows: [...current.rows, ...next.rows], nextCursor: next.nextCursor } : next));
            setReadAt(Date.now());
            readKept();
            setPart(dayPart(hourInZone(new Date(), timezone)));
          },
        });
      return read(after, null);
    },
    [sendHttpRequest, repId, timezone, readKept]
  );

  useEffect(() => {
    if (pending || server.takeServer()) return;
    void load();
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

  useKeptAnswers(useCallback(() => void load(), [load]));
  // Theirs from the server, and this phone's own when the server never heard.
  const waiting = repId ? [] : [...(list?.questions ?? []), ...(kept ?? []).filter((mine) => !list?.questions.some((question) => question.key === mine.key))].filter((question) => !answered.includes(question.key));
  // Back from WhatsApp to a page that was closed: asked at once, once.
  const [askedOnce, setAskedOnce] = useState(false);
  if (list && kept && !askedOnce) {
    setAskedOnce(true);
    if (waiting.length && !asked) setAsked(waiting[0]);
  }
  const onAnswered = (question: SentQuestion, sent: boolean, message: string) => {
    setAsked(null);
    setAnswered((keys) => [...keys, question.key]);
    // A receipt settles no row: only the list is read again.
    if (sent && !leavesFollowUp(question.purpose)) return clear(question.buyer.id, message);
    snackbar.show({ message });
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

  // Cleared in order, so the next message is usually worded by then (15 §10).
  const aheadOf = (items: DailyRowData[], index: number) => {
    const next = items[index + 1];
    return next?.action === DailyAction.SendMessage && !next.optedOut ? next.buyer.id : undefined;
  };
  const rows = (items: DailyRowData[]) => items.map((row, index) => (
    <DailyRow
      key={row.buyer.id}
      row={row}
      locale={locale}
      now={readAt}
      open={shownId === row.buyer.id}
      onToggle={() => toggle(row.buyer.id)}
      team={list.team}
      ahead={aheadOf(items, index)}
      onCleared={(message) => clear(row.buyer.id, message)}
      onRefresh={() => load()}
      onAsk={setAsked}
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
      {waiting.length > 0 && (
        <section aria-label={messageContent.waiting} className={CARD}>
          <ul className="divide-y divide-cf1f5f9">
            {waiting.map((question) => (
              <li key={question.key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-c16 text-c0f172a">{messageContent.waitingLine(question.buyer.name, formatInZone(question.openedAt, timezone, locale))}</span>
                <Button variant={ButtonVariant.Secondary} className="shrink-0" onClick={() => setAsked(question)}>
                  {messageContent.answer}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <SentSheet question={asked} onAnswered={onAnswered} onClose={() => { setAsked(null); load(); }} />
      {/* "Did you send it?" first: two sheets are never open at once. */}
      {!asked && <LazyTour />}
      {list.receiptsToTell.length > 0 && <ReceiptWarnings receipts={list.receiptsToTell} />}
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
