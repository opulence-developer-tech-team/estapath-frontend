"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Change from "@/components/metrics/Change";
import Definition from "@/components/metrics/Definition";
import MetricCard, { CARD } from "@/components/metrics/MetricCard";
import MonthsChart from "@/components/metrics/MonthsChart";
import { useIsOwner } from "@/hooks/usePermission";
import { metricListPage } from "@/constants/metrics";
import { countOf, METRICS, metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { CollectionsSectionProps } from "@/types/metrics";
import { ComparisonBasis, FigureUnit, MetricKey, PerformanceSection } from "@/utils/enum";
import { timeInZone } from "@/utils/format";
import { earlierNames, isPartMonth, periodName, writeFigure } from "@/utils/metrics";

const GRID = "grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4";
const HEADING = "text-c16 font-inter-700 text-c0f172a";
const NOTE = "text-c14 text-c5b6b80";
const LINK = "inline-flex min-h-12 items-center text-c16 font-inter-600 text-c1a5c48 underline decoration-c7c8ba1 underline-offset-4";

// Money received, money owed on the last day, and whether reminders work
// (16 §6, §11.1). The same figures as Collections and the sale pages.
export default function CollectionsSection({ data, filters }: CollectionsSectionProps) {
  const { timezone, locale } = useSelector((state: RootState) => state.auth.organization) ?? {};
  const isOwner = useIsOwner();
  const { period, currency, figures, reminders, now } = data;
  const card = { currency, ...earlierNames(period, locale) };
  const list = (metric: MetricKey) => metricListPage(metric, filters);
  const money = (minor: number) => writeFigure(minor, FigureUnit.Money, currency, locale);
  const amount = (metric: MetricKey) => ({ metric, figure: figures[metric], unit: FigureUnit.Money, ...card });
  const [refunded, reminded, paid] = [MetricKey.Refunded, MetricKey.Reminded, MetricKey.PaidAfterReminder].map((metric) => figures[metric].value ?? 0);
  // Once the 14 days are over there will be something to compare with.
  const isComparable = period.comparison.basis !== ComparisonBasis.None && !isPartMonth(period);
  const isToday = data.asOf === period.today;
  const overdue = figures[MetricKey.Overdue];
  // The figure leaves out what payments being checked cover; the comparison
  // can't, on either side (16 §6.4).
  const countsChecked = overdue.difference !== undefined && overdue.difference !== (overdue.value ?? 0) - (overdue.earlier ?? 0);

  return (
    <div className="flex flex-col gap-6">
      {(!isOwner || period.person) && <p className={NOTE}>{metricsContent.moneyFollows}</p>}
      <section aria-labelledby="metrics-received" className="flex flex-col gap-3">
        <h2 id="metrics-received" className={HEADING}>
          {metricsContent.received}
        </h2>
        <ul aria-labelledby="metrics-received" className={GRID}>
          <MetricCard {...amount(MetricKey.Collected)} href={list(MetricKey.Collected)} wide>
            {data.collectedCount > 0 && <span className={NOTE}>{metricsContent.fromPayments(data.collectedCount)}</span>}
          </MetricCard>
          {refunded > 0 && (
            <>
              <MetricCard {...amount(MetricKey.Refunded)} href={list(MetricKey.Refunded)} wide />
              <MetricCard {...amount(MetricKey.KeptAfterRefunds)} wide />
            </>
          )}
        </ul>
      </section>

      <MonthsChart title={metricsContent.collectedByMonth} months={data.months} unit={FigureUnit.Money} currency={currency} today={period.today} section={PerformanceSection.Collections} person={filters.person} />

      <section aria-labelledby="metrics-owed" className="flex flex-col gap-3">
        <h2 id="metrics-owed" className={HEADING}>
          {isToday ? metricsContent.owedToday : metricsContent.owedOn(periodName(data.asOf, data.asOf, period.today, locale))}
        </h2>
        <ul aria-labelledby="metrics-owed" className={GRID}>
          <MetricCard {...amount(MetricKey.Outstanding)} href={list(MetricKey.Outstanding)} wide />
          <MetricCard {...amount(MetricKey.Overdue)} href={list(MetricKey.Overdue)} wide>
            {countsChecked && <span className={NOTE}>{metricsContent.countsChecked}</span>}
            {data.coveredMinor > 0 && <span className={NOTE}>{metricsContent.covered(money(data.coveredMinor))}</span>}
          </MetricCard>
          <MetricCard metric={MetricKey.OverdueBuyers} figure={figures[MetricKey.OverdueBuyers]} href={list(MetricKey.OverdueBuyers)} wide {...card} />
        </ul>
      </section>

      <section aria-label={METRICS[MetricKey.PaidAfterReminder].label} className={`${CARD} flex flex-col gap-1`}>
        <div className="flex items-start justify-between gap-1">
          <h2 className={HEADING}>{METRICS[MetricKey.PaidAfterReminder].label}</h2>
          <Definition metric={MetricKey.PaidAfterReminder} />
        </div>
        {reminded === 0 ? (
          <p className="text-c16 text-c0f172a">{metricsContent.remindedNone}</p>
        ) : (
          <>
            <Link href={list(MetricKey.Reminded)} className={LINK}>
              {metricsContent.reminded(reminded)}
            </Link>
            {paid > 0 ? (
              <Link href={list(MetricKey.PaidAfterReminder)} className={LINK}>
                {metricsContent.paidAfter(paid)}
              </Link>
            ) : (
              <p className="text-c16 text-c0f172a">{metricsContent.paidAfter(0)}</p>
            )}
            <Change metric={MetricKey.PaidAfterReminder} figure={figures[MetricKey.PaidAfterReminder]} unit={FigureUnit.Count} {...card} />
          </>
        )}
        {(reminders.stillOpen > 0 || (reminded > 0 && !reminders.isCompared && isComparable)) && (
          <p className={NOTE}>{metricsContent.stillOpen(reminders.stillOpen, isComparable)}</p>
        )}
      </section>

      {now.waitingCount > 0 && (
        <section aria-labelledby="metrics-now" className="flex flex-col gap-3">
          <div>
            <h2 id="metrics-now" className={HEADING}>
              {metricsContent.now}
            </h2>
            <p className={NOTE}>{metricsContent.nowAt(timeInZone(new Date(now.at), timezone))}</p>
          </div>
          <ul aria-labelledby="metrics-now" className={GRID}>
            <MetricCard metric={MetricKey.WaitingToBeVerified} figure={{ value: now.waitingMinor }} unit={FigureUnit.Money} href={list(MetricKey.WaitingToBeVerified)} wide {...card}>
              <span className={NOTE}>{countOf(now.waitingCount, "payment", "payments")}</span>
            </MetricCard>
          </ul>
        </section>
      )}
    </div>
  );
}
