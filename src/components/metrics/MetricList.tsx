"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { buyerPage } from "@/constants/buyer";
import { paymentPage } from "@/constants/payment";
import { performancePage, rowsPath } from "@/constants/metrics";
import { salePage } from "@/constants/sale";
import { STAGE_LABELS } from "@/resources/buyers";
import { countOf, METRICS, metricsContent, PEOPLE, ROW_NOUN } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { MetricListProps, MetricRow, MetricRows } from "@/types/metrics";
import { ButtonVariant, HttpMethod, IconName, LoadingShape } from "@/utils/enum";
import { formatCalendarDate, formatDateInZone, formatInZone, todayInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { periodName, RIGHT_NOW, sectionOf, STANDING } from "@/utils/metrics";

const ROW = "flex min-h-16 flex-col justify-center gap-0.5 px-4 py-3";

// The records behind one figure: as many rows as the figure says (16 §11.3).
export default function MetricList({ metric, filters, initial, pending }: MetricListProps) {
  const { timezone, locale } = useSelector((state: RootState) => state.auth.organization) ?? {};
  const { sendHttpRequest, isLoading, error } = useHttp();
  const server = useServerData(initial);
  const [data, setData] = useState<MetricRows | null>(server.first?.[0] ?? null);
  const path = metric && rowsPath(metric, filters);
  useClearOnHide(() => setData(null));

  useEffect(() => {
    if (!path || pending || server.takeServer()) return;
    sendHttpRequest({ requestConfig: { url: path, method: HttpMethod.Get }, successRes: (res) => setData(res.data.data as MetricRows) });
    // server is this mount's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sendHttpRequest, pending, path]);

  if (!metric) return <EmptyState message={metricsContent.listMissing} />;
  const more = () =>
    sendHttpRequest({
      requestConfig: { url: rowsPath(metric, filters, data!.nextPage!), method: HttpMethod.Get },
      successRes: (res) => {
        const next = res.data.data as MetricRows;
        setData((shown) => shown && { ...next, rows: [...shown.rows, ...next.rows] });
      },
    });

  const section = sectionOf(metric);
  const noun = ROW_NOUN[metric] ?? PEOPLE;
  const money = (minor: number) => formatMoney(minor, data!.currency, locale);
  const when = (row: MetricRow) => (row.at ? (row.paymentId ? formatDateInZone : formatInZone)(row.at, timezone, locale) : row.date ? formatCalendarDate(row.date, locale) : "");
  const dates = (rows: MetricRows) => {
    const today = todayInZone(timezone ?? "UTC");
    const { from, to } = rows.period;
    return RIGHT_NOW.includes(metric) ? metricsContent.now : STANDING.includes(metric) ? metricsContent.onDay(periodName(to, to, today, locale)) : periodName(from, to, today, locale);
  };
  const describe = (row: MetricRow) =>
    [row.sale && `${row.sale.unitLabel}, ${row.sale.estateName}`, STANDING.includes(metric) ? undefined : when(row), !row.sale && row.buyer && STAGE_LABELS[row.buyer.stage], row.isCancelled && metricsContent.cancelledRow, row.buyer?.isRemoved && metricsContent.removedBuyer].filter(Boolean).join(" · ");
  const hrefOf = (row: MetricRow) => (row.paymentId ? paymentPage(row.paymentId) : row.sale ? salePage(row.sale.id) : row.buyer && !row.buyer.isRemoved ? buyerPage(row.buyer.id) : undefined);
  const inside = (row: MetricRow) => (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-c16 font-inter-600 break-words text-c0f172a">{row.buyer?.name ?? metricsContent.noBuyer}</span>
        {row.amountMinor !== undefined && <span className="shrink-0 text-c16 font-inter-700 tabular-nums text-c0f172a">{money(row.amountMinor)}</span>}
      </span>
      <span className="text-c14 text-c5b6b80">{describe(row)}</span>
    </>
  );

  return (
    <div data-ui-m className="flex flex-col gap-4 [&>header]:mb-0">
      <Link href={performancePage(section, filters)} className="inline-flex min-h-12 items-center gap-2 self-start text-c14 font-inter-600 text-c1a5c48 hover:underline">
        <Icon name={IconName.Back} />
        {metricsContent.back(metricsContent.sections[section])}
      </Link>
      <PageHeader title={METRICS[metric].label} description={data ? dates(data) : undefined} />
      {!data ? (
        error ? <FormError message={error} /> : <LoadingState message={metricsContent.listLoading} shape={LoadingShape.List} />
      ) : (
        <>
          <p className="text-c16 text-c0f172a" data-testid="metric-count">
            {data.totalMinor === undefined || data.count === 0 ? countOf(data.count, ...noun) : metricsContent.listTotal(data.count, noun, money(data.totalMinor))}
          </p>
          <p className="text-c14 text-c5b6b80">{METRICS[metric].definition[0]}</p>
          {data.count === 0 ? (
            <EmptyState message={metricsContent.listEmpty} />
          ) : (
            <ul aria-label={METRICS[metric].label} className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {data.rows.map((row, index) => {
                const href = hrefOf(row);
                return (
                  <li key={index}>
                    {row.isAnotherRep ? (
                      <p className={`${ROW} text-c16 text-c5b6b80`}>{metricsContent.anotherRep}</p>
                    ) : href ? (
                      <Link href={href} className={`${ROW} hover:bg-cf8fafc`}>
                        {inside(row)}
                      </Link>
                    ) : (
                      <div className={ROW}>{inside(row)}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <FormError message={error} />
          {data.nextPage && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-c14 text-c5b6b80">{metricsContent.showing(data.rows.length, data.count)}</p>
              <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={more}>
                {metricsContent.showMore}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
