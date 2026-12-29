"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Change from "@/components/metrics/Change";
import Definition from "@/components/metrics/Definition";
import MetricCard, { CARD } from "@/components/metrics/MetricCard";
import MonthsChart from "@/components/metrics/MonthsChart";
import ButtonLink from "@/components/shared/ButtonLink";
import { useIsOwner } from "@/hooks/usePermission";
import { ROUTES } from "@/constants/auth";
import { metricListPage } from "@/constants/metrics";
import { buyersContent } from "@/resources/buyers";
import { METRICS, metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { SalesSectionProps } from "@/types/metrics";
import { FigureUnit, MetricKey, PerformanceSection } from "@/utils/enum";
import { timeInZone } from "@/utils/format";
import { duration, earlierNames, monthName } from "@/utils/metrics";

const STEPS = [MetricKey.Enquiries, MetricKey.Qualified, MetricKey.InspectionsBooked, MetricKey.InspectionsCompleted, MetricKey.Purchases];
const LINK = "inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline decoration-c7c8ba1 underline-offset-4";

const Heading = ({ metric }: { metric: MetricKey }) => (
  <div className="flex items-start justify-between gap-1">
    <h2 className="text-c16 font-inter-700 text-c0f172a">{METRICS[metric].label}</h2>
    <Definition metric={metric} />
  </div>
);

// Enquiry to purchase, time to first contact, and what stands now (16 §11.1).
export default function SalesSection({ data, filters }: SalesSectionProps) {
  const { timezone, locale } = useSelector((state: RootState) => state.auth.organization) ?? {};
  const isOwner = useIsOwner();
  const { period, currency, figures, firstContact, rates, now } = data;
  const list = (metric: MetricKey) => metricListPage(metric, filters);
  const count = (metric: MetricKey) => figures[metric].value ?? 0;
  const card = { currency, ...earlierNames(period, locale) };
  const nothing = [...STEPS, MetricKey.SalesCancelled, MetricKey.NoShows].every((metric) => count(metric) === 0);

  return (
    <div className="flex flex-col gap-6">
      {nothing ? (
        <section className="flex flex-col items-start gap-3 rounded-c12 border border-dashed border-c7c8ba1 bg-cffffff p-6">
          <h2 className="text-c18 font-inter-700 text-c0f172a">{metricsContent.emptyTitle}</h2>
          <p className="text-c16 text-c5b6b80">{isOwner ? metricsContent.emptyOwner : metricsContent.emptyRep}</p>
          <ButtonLink href={ROUTES.BUYER_NEW}>{buyersContent.add}</ButtonLink>
        </section>
      ) : (
        <>
          <ul aria-label={metricsContent.happened} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
            {STEPS.map((metric) => (
              <MetricCard key={metric} metric={metric} figure={figures[metric]} href={list(metric)} {...card}>
                {metric === MetricKey.InspectionsBooked && data.bookedThenCancelled > 0 && <span className="text-c14 text-c5b6b80">{metricsContent.laterCancelled(data.bookedThenCancelled)}</span>}
                {metric === MetricKey.InspectionsCompleted && count(MetricKey.NoShows) > 0 && (
                  <Link href={list(MetricKey.NoShows)} className={LINK}>
                    {metricsContent.noShows(count(MetricKey.NoShows))}
                  </Link>
                )}
              </MetricCard>
            ))}
            <MetricCard metric={MetricKey.SalesValue} figure={figures[MetricKey.SalesValue]} unit={FigureUnit.Money} href={list(MetricKey.SalesValue)} wide {...card} />
            {count(MetricKey.SalesCancelled) > 0 && (
              <MetricCard metric={MetricKey.SalesCancelled} figure={{ value: data.cancelledValueMinor }} unit={FigureUnit.Money} href={list(MetricKey.SalesCancelled)} wide {...card}>
                <span className="text-c14 text-c5b6b80">{metricsContent.cancelledSales(count(MetricKey.SalesCancelled))}</span>
              </MetricCard>
            )}
          </ul>

          <section aria-label={METRICS[MetricKey.Per100].label} className={`${CARD} flex flex-col gap-2`}>
            <Heading metric={MetricKey.Per100} />
            {rates[0].per100 === undefined && <p className="text-c14 text-c5b6b80">{metricsContent.ratesFew(rates[0].of)}</p>}
            {rates[0].of > 0 && (
              <ul className="flex flex-col gap-1 text-c16 text-c0f172a">
                {rates.map((rate) => (
                  <li key={rate.step}>{rate.per100 === undefined ? metricsContent.rateCounts(rate.step, rate.count, rate.of) : metricsContent.rate(rate.step, rate.per100, rate.count, rate.of)}</li>
                ))}
              </ul>
            )}
            <p className="text-c14 text-c5b6b80">
              {metricsContent.ratesNote} {data.importedPurchases > 0 && metricsContent.importedPurchases(data.importedPurchases)}
            </p>
          </section>

          <section aria-label={METRICS[MetricKey.FirstContact].label} className={`${CARD} flex flex-col gap-1`}>
            <Heading metric={MetricKey.FirstContact} />
            {firstContact.average.value === null ? (
              <p className="text-c18 font-inter-600 text-c0f172a">{metricsContent.firstContactNone}</p>
            ) : (
              <>
                <p className="text-c24 font-inter-700 tabular-nums text-c0f172a">{metricsContent.average(duration(firstContact.average.value))}</p>
                {firstContact.median.value !== null && <p className="text-c16 text-c334155">{metricsContent.median(duration(firstContact.median.value))}</p>}
                <Change metric={MetricKey.FirstContact} figure={firstContact.average} unit={FigureUnit.Minutes} {...card} />
              </>
            )}
            <div className="flex flex-wrap gap-x-6">
              {count(MetricKey.NotYetContacted) > 0 && (
                <Link href={list(MetricKey.NotYetContacted)} className={LINK}>
                  {metricsContent.notYetContacted(count(MetricKey.NotYetContacted))}
                </Link>
              )}
              {count(MetricKey.NotTimed) > 0 && (
                <Link href={list(MetricKey.NotTimed)} className={LINK}>
                  {metricsContent.notTimed(count(MetricKey.NotTimed))}
                </Link>
              )}
            </div>
          </section>
        </>
      )}

      <MonthsChart title={metricsContent.enquiriesByMonth} months={data.months} currency={currency} today={period.today} section={PerformanceSection.Sales} person={filters.person} />

      <section aria-labelledby="metrics-now" className="flex flex-col gap-3">
        <div>
          <h2 id="metrics-now" className="text-c16 font-inter-700 text-c0f172a">
            {metricsContent.now}
          </h2>
          <p className="text-c14 text-c5b6b80">{metricsContent.nowAt(timeInZone(new Date(now.at), timezone))}</p>
        </div>
        <ul aria-labelledby="metrics-now" className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
          <MetricCard metric={MetricKey.OverdueFollowUps} figure={{ value: now.overdueFollowUps }} href={list(MetricKey.OverdueFollowUps)} {...card}>
            {now.typedFollowUps !== undefined && period.comparison.baselineMonth && <span className="text-c14 text-c5b6b80">{metricsContent.typedFollowUps(monthName(period.comparison.baselineMonth, period.today, locale), now.typedFollowUps, now.overdueFollowUps)}</span>}
          </MetricCard>
        </ul>
      </section>
    </div>
  );
}
