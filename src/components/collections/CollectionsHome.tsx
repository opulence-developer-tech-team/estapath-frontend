"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import OverdueSaleRow from "@/components/collections/OverdueSaleRow";
import EmptyState from "@/components/shared/EmptyState";
import ExportCsvButton from "@/components/shared/ExportCsvButton";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { useIsOwner, usePermission } from "@/hooks/usePermission";
import { COLLECTIONS_API } from "@/constants/collections";
import { collectionsContent } from "@/resources/collections";
import { cardDescriptions } from "@/resources/cards";
import { RootState } from "@/store/redux";
import { CollectionsData } from "@/types/collections";
import { ServerScreenProps } from "@/types/serverData";
import { formatMoney } from "@/utils/money";
import { addDaysToDate, formatCalendarDate, formatDateInZone } from "@/utils/format";
import { HttpMethod, IconName, Permission, LoadingShape } from "@/utils/enum";

const CARD = "flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card md:p-5";

const Figure = ({ icon, label, value, tone }: { icon: IconName; label: string; value: string; tone?: string }) => (
  <span className="flex items-start justify-between gap-3">
    <span className="min-w-0">
      <span className="block text-c14 font-inter-600 text-c334155">{label}</span>
      {/* A money figure never breaks in the middle (UI-M: "₦875,0 / 00" in a quarter-width card). */}
      <span className={`mt-1 block whitespace-nowrap text-c24 font-inter-700 tabular-nums ${tone ?? "text-c0f172a"}`}>{value}</span>
    </span>
    <span aria-hidden className="hidden size-10 shrink-0 place-items-center rounded-c10 bg-cf1f5f9 text-c334155 sm:grid">
      <Icon name={icon} />
    </span>
  </span>
);

// /collections: money in this month (confirmed and waiting), what is
// overdue (less what pending payments cover), what falls due soon, and the
// overdue buyers, most overdue first. A rep sees their own buyers.
// Doc 10 §8: the web server usually read the figures already (`initial`),
// for the first paint only; `pending`: its answer is still on the way.
export default function CollectionsHome({ initial, pending }: ServerScreenProps<[CollectionsData]>) {
  const isOwner = useIsOwner();
  const canExport = usePermission(Permission.ExportData);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const locale = organization?.locale;
  const { sendHttpRequest, error } = useHttp();
  const server = useServerData(initial);
  const [data, setData] = useState<CollectionsData | null>(server.first?.[0] ?? null);
  useClearOnHide(() => setData(null));

  useEffect(() => {
    if (pending || server.takeServer()) return;
    sendHttpRequest({
      requestConfig: { url: COLLECTIONS_API.SUMMARY, method: HttpMethod.Get },
      successRes: (res) => setData(res.data.data as CollectionsData),
    });
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendHttpRequest, pending]);

  const header = <PageHeader title={collectionsContent.title} description={isOwner ? collectionsContent.description : collectionsContent.descriptionRep} />;
  if (!data) {
    return (
      <>
        {header}
        {error ? <FormError message={error} /> : <LoadingState message={collectionsContent.loading} shape={LoadingShape.Detail} />}
      </>
    );
  }
  const { totals, overdue } = data;
  const money = (minor: number) => formatMoney(minor, totals.currency, locale);
  const timezone = organization?.timezone;
  // The last day counted "in the next 7 (30) days", today included.
  const until = (days: number) => formatCalendarDate(addDaysToDate(totals.today, days - 1), locale);
  const describe = (text: string) => <span className="text-body-s text-c5b6b80">{text}</span>;

  return (
    <>
      {header}
      <section aria-label={collectionsContent.figures} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-start md:gap-4 2xl:grid-cols-4">
        <div className={CARD}>
          <Figure icon={IconName.Money} label={collectionsContent.collected} value={money(totals.collectedMinor)} />
          {describe(cardDescriptions.collected(formatDateInZone(totals.monthStart, timezone, locale)))}
          <span className="text-c14 text-c5b6b80">{collectionsContent.collectedHint(totals.collectedCount)}</span>
          <span className="text-c14 text-c334155">{totals.pendingCount > 0 ? collectionsContent.pending(money(totals.pendingMinor), totals.pendingCount) : collectionsContent.noPending}</span>
        </div>
        <div className={CARD}>
          <Figure icon={IconName.Alert} label={collectionsContent.overdue} value={money(totals.overdueMinor)} tone={totals.overdueMinor > 0 ? "text-cbe123c" : undefined} />
          {describe(cardDescriptions.overdue)}
          <span className="text-c14 text-c5b6b80">{totals.overdueBuyers > 0 ? collectionsContent.overdueHint(totals.overdueBuyers) : collectionsContent.nothingOverdue}</span>
          {totals.coveredSales > 0 && <span className="text-c14 text-c334155">{collectionsContent.covered(money(totals.coveredMinor), totals.coveredSales)}</span>}
        </div>
        <div className={CARD}>
          <Figure icon={IconName.Calendar} label={collectionsContent.dueNext7} value={money(totals.dueNext7Minor)} />
          {describe(cardDescriptions.dueNext7(until(7)))}
          <span className="text-c14 text-c5b6b80">{collectionsContent.dueHint(totals.dueNext7Count)}</span>
        </div>
        <div className={CARD}>
          <Figure icon={IconName.Calendar} label={collectionsContent.dueNext30} value={money(totals.dueNext30Minor)} />
          {describe(cardDescriptions.dueNext30(until(30)))}
          <span className="text-c14 text-c5b6b80">{collectionsContent.dueHint(totals.dueNext30Count)}</span>
        </div>
      </section>

      <section aria-labelledby="overdue-buyers" className="mt-6 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
        <div className="border-b border-cf1f5f9 px-4 py-3">
          <h2 id="overdue-buyers" className="flex items-center gap-2 text-c16 font-inter-700 text-c0f172a">
            {collectionsContent.listTitle}
            <span className="tabular-nums text-c5b6b80">({overdue.count})</span>
          </h2>
          <p className="mt-0.5 text-body-s text-c5b6b80">{cardDescriptions.overdueList}</p>
        </div>
        {overdue.count === 0 ? (
          <div className="p-4">
            <EmptyState message={collectionsContent.listEmpty} />
          </div>
        ) : (
          <>
            <ul aria-labelledby="overdue-buyers" className="divide-y divide-cf1f5f9">
              {overdue.items.map((item) => (
                <OverdueSaleRow key={item.saleId} item={item} currency={totals.currency} locale={locale} showRep={isOwner} />
              ))}
            </ul>
            {overdue.count > overdue.items.length && <p className="px-4 py-2 text-c14 text-c5b6b80">{collectionsContent.showingOf(overdue.items.length, overdue.count)}</p>}
          </>
        )}
      </section>

      {canExport && (
        <section aria-labelledby="collections-exports" className="mt-6 flex flex-col gap-3">
          <h2 id="collections-exports" className="text-c16 font-inter-700 text-c0f172a">
            {collectionsContent.exportsTitle}
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ExportCsvButton url={COLLECTIONS_API.EXPORT_PAYMENTS} label={collectionsContent.exportPayments} fallbackName="payments.csv" />
            <ExportCsvButton url={COLLECTIONS_API.EXPORT_SALES} label={collectionsContent.exportSales} fallbackName="sales.csv" />
          </div>
        </section>
      )}
    </>
  );
}
