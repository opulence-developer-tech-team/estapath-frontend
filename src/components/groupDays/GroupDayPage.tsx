"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import DayBuyerRow from "@/components/groupDays/DayBuyerRow";
import DayFigures from "@/components/groupDays/DayFigures";
import { DayAsked, DayToTell } from "@/components/groupDays/DayPeople";
import OutcomeForm from "@/components/inspections/LazyOutcomeForm";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { sheetLater } from "@/components/shared/sheetLater";
import Sheet from "@/components/shared/Sheet";
import StatusBadge from "@/components/shared/StatusBadge";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useGateMarks } from "@/hooks/useGateMarks";
import { useGroupDay } from "@/hooks/useGroupDay";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { GROUP_DAYS_PAGE, groupDayAddPage, groupDayApi, groupDayBuyerApi, groupDayChangePage, groupDayInvitePage } from "@/constants/groupDay";
import { DAY_STATUS, groupDaysContent, MARK_LABELS } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { DayPerson, GroupDayBuyer, GroupDayData } from "@/types/groupDay";
import { ServerScreenProps } from "@/types/serverData";
import { ButtonVariant, HttpMethod, InspectionStatus, LoadingShape, Role } from "@/utils/enum";
import { InspectionDayStatus } from "@/utils/paperEnum";
import { formatInZone } from "@/utils/format";
import { dayState } from "@/utils/groupDay";

// After the page itself, so it opens fast at the gate; and before anybody taps,
// because there may be no network there by then.
const DayBuyerSheet = sheetLater(() => import("@/components/groupDays/DayBuyerSheet"), ({ row }) => Boolean(row));
const DayMessages = sheetLater(() => import("@/components/groupDays/DayMessages"), ({ person }) => Boolean(person));
const ArrivalSheet = sheetLater(() => import("@/components/groupDays/ArrivalSheet"), ({ open }) => open);
const CloseDaySheet = sheetLater(() => import("@/components/groupDays/CloseDaySheet"), ({ open }) => open);
const GateSheet = sheetLater(() => import("@/components/groupDays/GateSheet"), ({ open }) => open);
const CancelDaySheet = sheetLater(() => import("@/components/groupDays/CancelDaySheet"), ({ open }) => open);
const SHEETS = [DayBuyerSheet, ArrivalSheet, CloseDaySheet, GateSheet, CancelDaySheet];

enum DaySheet {
  Buyer = "buyer",
  Cancel = "cancel",
  Arrival = "arrival",
  Close = "close",
  Gate = "gate",
}

// A list this long needs its own search.
const SEARCH_FROM = 8;

// /inspections/days/[id]: a group day and the buyers on it this person may see.
export default function GroupDayPage(props: ServerScreenProps<[GroupDayData]>) {
  const { id, data, error, load } = useGroupDay(props);
  const { isOwner, locale } = {
    isOwner: useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin,
    locale: useSelector((state: RootState) => state.auth.organization?.locale),
  };
  const snackbar = useSnackbar();
  const hydrated = useHydrated();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<GroupDayBuyer | null>(null);
  // Came, and how it went is being written.
  const [came, setCame] = useState<GroupDayBuyer | null>(null);
  const [person, setPerson] = useState<DayPerson["buyer"] | null>(null);
  const [sheet, setSheet] = useState<DaySheet | null>(null);
  // Kept once opened, so closing one plays its own way out.
  const [opened, setOpened] = useState<DaySheet[]>([]);
  const openSheet = (which: DaySheet) => {
    setOpened((was) => [...was, which]);
    setSheet(which);
  };
  const undo = useHttp();
  const reopen = useHttp();
  const [undoing, setUndoing] = useState<string | null>(null);
  const nameOf = (buyerId: string) => data?.buyers.find((row) => row.buyer.id === buyerId)?.buyer.name ?? groupDaysContent.cannotOpen;
  // The latest for the hook below, which answers whenever a mark is saved.
  const gate = useGateMarks(id, (buyerIds) => {
    if (buyerIds.length) snackbar.show({ message: buyerIds.map((buyerId) => groupDaysContent.markSaved(nameOf(buyerId))).join(" ") });
    void load();
  });

  useEffect(() => SHEETS.forEach((part) => part.ahead()), []);

  const back = (
    <Link href={GROUP_DAYS_PAGE} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
      {groupDaysContent.back}
    </Link>
  );
  if (!data) {
    return (
      <div data-ui-m>
        {back}
        <PageHeader title={groupDaysContent.title} />
        {error ? <FormError message={error} /> : <LoadingState message={groupDaysContent.dayLoading} shape={LoadingShape.Detail} />}
      </div>
    );
  }

  const { day, can, buyers } = data;
  const isOpen = day.status === InspectionDayStatus.Open;
  const state = dayState(day);
  const text = search.trim().toLowerCase();
  const shown = text ? buyers.filter((row) => row.buyer.name.toLowerCase().includes(text)) : buyers;
  const title = isOwner || can.canMarkAll ? groupDaysContent.buyersTitle : groupDaysContent.yourBuyersTitle;
  const close = () => {
    setSheet(null);
    setEditing(null);
    setPerson(null);
    setCame(null);
  };
  const has = (which: DaySheet) => opened.includes(which);
  const changed = (message: string) => {
    close();
    snackbar.show({ message });
    void load();
  };
  const people = { data, showRep: isOwner, onMessage: setPerson, onChanged: changed };
  const undoMark = (row: GroupDayBuyer) => {
    const waiting = gate.waiting.find((mark) => mark.buyerId === row.buyer.id);
    if (waiting) return gate.forget(waiting.key);
    setUndoing(row.buyer.id);
    undo.sendHttpRequest({
      requestConfig: { url: `${groupDayBuyerApi(id, row.buyer.id)}/undo`, method: HttpMethod.Post, body: { seen: row.status } },
      successRes: (res) => changed(res.data.data.removed ? groupDaysContent.undoneArrival(row.buyer.name) : groupDaysContent.undone),
    });
  };

  const details = (
    <section aria-label={groupDaysContent.title} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-c18 font-inter-700 tabular-nums text-c0f172a">{day.status === InspectionDayStatus.Cancelled ? DAY_STATUS[day.status].label : groupDaysContent.seats(day.seatsTaken, day.seats)}</p>
        <StatusBadge label={state.label} tone={state.tone} />
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-c16 sm:grid-cols-2">
        {[
          [groupDaysContent.meetAt, day.meetingPoint],
          [groupDaysContent.inCharge, day.inCharge.name],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-c14 text-c5b6b80">{label}</dt>
            <dd className="wrap-break-word text-c0f172a">{value}</dd>
          </div>
        ))}
      </dl>
      {day.note && <p className="whitespace-pre-line wrap-break-word text-c14 text-c334155">{day.note}</p>}
      {day.cancelReason && <p className="wrap-break-word text-c16 text-c334155">{groupDaysContent.cancelledBecause(day.cancelReason)}</p>}
      {can.canChange && (
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={groupDayChangePage(id)} variant={ButtonVariant.Secondary}>
            {groupDaysContent.change}
          </ButtonLink>
          <Button variant={ButtonVariant.Secondary} onClick={() => openSheet(DaySheet.Gate)}>
            {groupDaysContent.gate}
          </Button>
          <Button variant={ButtonVariant.Danger} onClick={() => openSheet(DaySheet.Cancel)}>
            {groupDaysContent.cancelDay}
          </Button>
        </div>
      )}
      {data.gate && <p className="text-c14 wrap-break-word text-c334155">{groupDaysContent.gateNow(data.gate.name)}</p>}
      {can.canClose && day.isMarking && (
        <Button className="self-start" onClick={() => openSheet(DaySheet.Close)}>
          {groupDaysContent.close}
        </Button>
      )}
      {can.canReopen && (
        <Button variant={ButtonVariant.Secondary} className="self-start" isLoading={reopen.isLoading} onClick={() => reopen.sendHttpRequest({ requestConfig: { url: `${groupDayApi(id)}/reopen`, method: HttpMethod.Post }, successRes: () => changed(groupDaysContent.reopened) })}>
          {groupDaysContent.reopen}
        </Button>
      )}
    </section>
  );
  const add = isOpen && <ButtonLink href={groupDayAddPage(id)}>{groupDaysContent.addBuyers}</ButtonLink>;
  const invite = isOpen && !day.stillToClose && (
    <ButtonLink href={groupDayInvitePage(id)} variant={ButtonVariant.Secondary} className="self-start">
      {groupDaysContent.invite}
    </ButtonLink>
  );
  const others = !isOwner && !can.canMarkAll && <p className="text-c14 text-c5b6b80">{groupDaysContent.others}</p>;
  const figures = (day.isMarking || day.status === InspectionDayStatus.Closed) && <DayFigures figures={data.figures} isOwner={isOwner} />;
  const onDay = buyers.filter((row) => row.isOnDay);
  const marked = (status: InspectionStatus) => onDay.filter((row) => row.status === status).length;
  const list = (
    <>
      {buyers.length >= SEARCH_FROM && (
        <Input label={groupDaysContent.search} type="search" inputMode="search" autoComplete="off" placeholder={placeholders.buyerSearch()} value={search} disabled={!hydrated} onChange={(event) => setSearch(event.target.value)} />
      )}
      {!buyers.length && <EmptyState message={isOwner ? groupDaysContent.noBuyers : groupDaysContent.noBuyersOfYours} />}
      {buyers.length > 0 && !shown.length && <EmptyState message={groupDaysContent.noMatch} />}
      {shown.length > 0 && (
        <ul aria-label={title} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
          {shown.map((row) => (
            <DayBuyerRow
              key={row.inspectionId}
              day={day}
              row={row}
              waiting={gate.waiting.find((mark) => mark.buyerId === row.buyer.id)}
              showRep={isOwner}
              isUndoing={undo.isLoading && undoing === row.buyer.id}
              onMark={(mark) => gate.tap(row.buyer.id, mark, row.status)}
              onUndo={() => undoMark(row)}
              onEdit={() => {
                setEditing(row);
                openSheet(DaySheet.Buyer);
              }}
              onOutcome={() => setCame(row)}
            />
          ))}
        </ul>
      )}
    </>
  );

  return (
    <div data-ui-m>
      {back}
      <PageHeader title={groupDaysContent.dayTitle(day.estate.name)} description={formatInZone(day.startsAt, day.timezone, locale)} />
      <div className="flex max-w-3xl flex-col gap-4">
        <FormError message={error ?? undo.error ?? reopen.error} />
        {gate.waiting.length > 0 && (
          <p role="status" className="rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c16 font-inter-500 text-c7a4a04">
            {groupDaysContent.waitingCount(gate.waiting.length)}
          </p>
        )}
        {gate.refused.map((mark) => (
          <div key={mark.key} role="alert" className="flex flex-col gap-3 rounded-c12 border border-cb42318 bg-cfdeceb px-4 py-3">
            <h2 className="text-c16 font-inter-700 text-cb42318">{groupDaysContent.notSaved}</h2>
            <p className="text-c16 wrap-break-word text-c0f172a">{groupDaysContent.notSavedLine(mark.dayId === id ? nameOf(mark.buyerId) : groupDaysContent.cannotOpen, MARK_LABELS[mark.mark], mark.refused!)}</p>
            <Button variant={ButtonVariant.Secondary} className="self-start" onClick={() => gate.forget(mark.key)}>
              {groupDaysContent.haveRead}
            </Button>
          </div>
        ))}
        {day.isMarking ? (
          // At the gate a queue is waiting: the list first, the rest under it.
          <>
            <section aria-label={title} className="flex flex-col gap-3">
              <h2 className="sr-only">{title}</h2>
              <p className="text-c16 font-inter-600 tabular-nums text-c0f172a">{groupDaysContent.counts(marked(InspectionStatus.Completed), marked(InspectionStatus.NoShow), marked(InspectionStatus.Scheduled))}</p>
              <Button variant={ButtonVariant.Secondary} onClick={() => openSheet(DaySheet.Arrival)}>
                {groupDaysContent.arrival}
              </Button>
              {list}
              {others}
              <div className="flex flex-wrap gap-2">
                {add}
                {invite}
              </div>
            </section>
            {details}
            <DayToTell {...people} />
            {figures}
          </>
        ) : (
          <>
            {details}
            <DayToTell {...people} />
            {figures}
            <section aria-label={title} className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-c18 font-inter-700 text-c0f172a">
                  {title} <span className="tabular-nums text-c5b6b80">{onDay.length}</span>
                </h2>
                {add}
              </div>
              {invite}
              {others}
              {list}
            </section>
          </>
        )}

        <DayAsked {...people} />
      </div>
      {/* After the page itself: it also asks again about a message sent before. */}
      {hydrated && <DayMessages dayId={id} person={person} onClose={close} onChanged={changed} />}
      {has(DaySheet.Buyer) && <DayBuyerSheet dayId={id} row={editing} onClose={close} onChanged={changed} />}
      {has(DaySheet.Cancel) && <CancelDaySheet dayId={id} open={sheet === DaySheet.Cancel} coming={buyers.filter((row) => row.isOnDay).length} onClose={close} onCancelled={() => changed(groupDaysContent.cancelled)} />}
      {has(DaySheet.Arrival) && <ArrivalSheet data={data} open={sheet === DaySheet.Arrival} onClose={close} onDone={changed} />}
      {has(DaySheet.Close) && <CloseDaySheet data={data} open={sheet === DaySheet.Close} waiting={gate.waiting.length} onClose={close} onDone={changed} />}
      {has(DaySheet.Gate) && <GateSheet data={data} open={sheet === DaySheet.Gate} onClose={close} onDone={changed} />}
      <Sheet title={came ? groupDaysContent.outcomeFor(came.buyer.name) : ""} open={Boolean(came)} onClose={close}>
        {came && <OutcomeForm key={came.inspectionId} inspection={{ id: came.inspectionId }} hasCame onSaved={() => changed(groupDaysContent.outcomeSaved(came.buyer.name))} onClose={close} />}
      </Sheet>
      <Sheet title={groupDaysContent.markedFirst} open={Boolean(gate.question)} onClose={() => gate.question && gate.answer(false)}>
        {gate.question && (
          <>
            <p className="text-c16 wrap-break-word text-c334155">{gate.question.text}</p>
            <Button onClick={() => gate.answer(true)}>{groupDaysContent.changeTo(MARK_LABELS[gate.question.mark])}</Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => gate.answer(false)}>
              {groupDaysContent.leaveIt}
            </Button>
          </>
        )}
      </Sheet>
    </div>
  );
}
