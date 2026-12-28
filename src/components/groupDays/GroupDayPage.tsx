"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useGroupDay } from "@/hooks/useGroupDay";
import { useHydrated } from "@/hooks/useHydrated";
import { GROUP_DAYS_PAGE, groupDayAddPage, groupDayChangePage } from "@/constants/groupDay";
import { DAY_STATUS, groupDaysContent, VISIT_STATUS } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { GroupDayBuyer, GroupDayData } from "@/types/groupDay";
import { ServerScreenProps } from "@/types/serverData";
import { BadgeTone, ButtonVariant, InspectionDayStatus, InspectionStatus, LoadingShape, Role } from "@/utils/enum";
import { formatInZone } from "@/utils/format";

// Opened by a tap, so loaded then: the page itself stays light at the gate.
const DayBuyerSheet = dynamic(() => import("@/components/groupDays/DayBuyerSheet"), { ssr: false });
const CancelDaySheet = dynamic(() => import("@/components/groupDays/CancelDaySheet"), { ssr: false });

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
  const [cancelling, setCancelling] = useState(false);
  // Kept once opened, so closing one plays its own way out.
  const [opened, setOpened] = useState({ buyer: false, cancel: false });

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
  const state = day.stillToClose ? { label: groupDaysContent.stillToClose, tone: BadgeTone.Overdue } : DAY_STATUS[day.status];
  const text = search.trim().toLowerCase();
  const shown = text ? buyers.filter((row) => row.buyer.name.toLowerCase().includes(text)) : buyers;
  const changed = (message: string) => {
    setEditing(null);
    setCancelling(false);
    snackbar.show({ message });
    void load();
  };

  return (
    <div data-ui-m>
      {back}
      <PageHeader title={groupDaysContent.dayTitle(day.estate.name)} description={formatInZone(day.startsAt, day.timezone, locale)} />
      <div className="flex max-w-3xl flex-col gap-4">
        <FormError message={error} />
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
              <Button
                variant={ButtonVariant.Danger}
                onClick={() => {
                  setOpened((was) => ({ ...was, cancel: true }));
                  setCancelling(true);
                }}
              >
                {groupDaysContent.cancelDay}
              </Button>
            </div>
          )}
        </section>

        <section aria-label={isOwner ? groupDaysContent.buyersTitle : groupDaysContent.yourBuyersTitle} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-c18 font-inter-700 text-c0f172a">
              {isOwner ? groupDaysContent.buyersTitle : groupDaysContent.yourBuyersTitle} <span className="tabular-nums text-c5b6b80">{buyers.filter((row) => row.isOnDay).length}</span>
            </h2>
            {isOpen && <ButtonLink href={groupDayAddPage(id)}>{groupDaysContent.addBuyers}</ButtonLink>}
          </div>
          {!isOwner && <p className="text-c14 text-c5b6b80">{groupDaysContent.others}</p>}
          {buyers.length >= SEARCH_FROM && (
            <Input label={groupDaysContent.search} type="search" inputMode="search" autoComplete="off" placeholder={placeholders.buyerSearch()} value={search} disabled={!hydrated} onChange={(event) => setSearch(event.target.value)} />
          )}
          {!buyers.length && <EmptyState message={isOwner ? groupDaysContent.noBuyers : groupDaysContent.noBuyersOfYours} />}
          {buyers.length > 0 && !shown.length && <EmptyState message={groupDaysContent.noMatch} />}
          {shown.length > 0 && (
            <ul className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {shown.map((row) => {
                const isNotMarked = row.status === InspectionStatus.Scheduled && (day.stillToClose || day.status === InspectionDayStatus.Closed);
                const badge = isNotMarked ? { label: groupDaysContent.notMarked, tone: BadgeTone.Overdue } : VISIT_STATUS[row.status];
                return (
                  <li key={row.inspectionId} className="flex items-center gap-3 px-4 py-3">
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="text-c16 font-inter-700 wrap-break-word text-c0f172a">
                        {row.buyer.name} {row.guests > 0 && <span className="text-c14 font-inter-500 text-c5b6b80">{groupDaysContent.withThem(row.guests)}</span>}
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={row.isOnDay || row.status !== InspectionStatus.Cancelled ? badge.label : groupDaysContent.offList} tone={badge.tone} />
                        {row.buyer.optedOut && <span className="text-c14 text-cb42318">{groupDaysContent.optedOut}</span>}
                        {isOwner && row.assignedTo && <span className="text-c14 text-c5b6b80">{groupDaysContent.rep(row.assignedTo)}</span>}
                      </span>
                    </span>
                    {isOpen && row.isOnDay && (
                      <Button
                        variant={ButtonVariant.Secondary}
                        className="shrink-0 px-4"
                        aria-label={groupDaysContent.edit(row.buyer.name)}
                        onClick={() => {
                          setOpened((was) => ({ ...was, buyer: true }));
                          setEditing(row);
                        }}
                      >
                        {groupDaysContent.editShort}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
      {opened.buyer && <DayBuyerSheet dayId={id} row={editing} onClose={() => setEditing(null)} onChanged={changed} />}
      {opened.cancel && <CancelDaySheet dayId={id} open={cancelling} coming={buyers.filter((row) => row.isOnDay).length} onClose={() => setCancelling(false)} onCancelled={() => changed(groupDaysContent.cancelled)} />}
    </div>
  );
}
