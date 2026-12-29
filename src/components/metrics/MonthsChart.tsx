"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import { CARD } from "@/components/metrics/MetricCard";
import { performancePage } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { MonthsChartProps } from "@/types/metrics";
import { FigureUnit } from "@/utils/enum";
import { monthName, shortFigure, writeFigure } from "@/utils/metrics";
import { cn } from "@/lib/utils";

// Stripes say "not over yet"; the words under the bar say it too.
const STRIPES = "bg-[repeating-linear-gradient(135deg,var(--color-c1a5c48)_0_4px,var(--color-ce6f0ec)_4px_8px)]";

// In pixels; the plot is 160, so the highest bar has room for its number.
const TALLEST = 128;

/**
 * Is it rising or falling? The one question a figure can't answer (16 §11.2).
 * Plain bars, no library. Each is a link to its month, read out with the exact
 * figure, so a screen reader needs no second copy. Not shown until there are
 * two months to look at.
 */
export default function MonthsChart({ title, months, unit = FigureUnit.Count, currency, today, section, person }: MonthsChartProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const most = Math.max(0, ...months.map((month) => month.value));
  if (months.length < 2 || most === 0) return null;
  return (
    <section aria-label={title} className={`${CARD} flex flex-col gap-3`} data-chart>
      <div>
        <h2 className="text-c16 font-inter-700 text-c0f172a">{title}</h2>
        <p className="text-c14 text-c5b6b80">{metricsContent.chartNote}</p>
      </div>
      <ol className="flex max-w-2xl">
        {months.map((month) => {
          const key = month.from.slice(0, 7);
          const exact = writeFigure(month.value, unit, currency, locale);
          return (
            <li key={key} className="min-w-0 flex-1">
              <Link
                href={performancePage(section, { from: month.from, to: month.to, person })}
                aria-label={`${monthName(key, today, locale)}${month.isSoFar ? ` ${metricsContent.soFar}` : ""}: ${exact}`}
                title={exact}
                className="flex flex-col items-center rounded-c10 pt-2 text-c0f172a hover:bg-cf1f5f9"
              >
                <span className="flex h-40 w-full flex-col items-center justify-end gap-1 border-b border-ce2e8f0">
                  <span className="text-c12 font-inter-600 tabular-nums whitespace-nowrap">{shortFigure(month.value, unit, currency, locale)}</span>
                  {/* An svg for its height attribute: the page's security policy
                      refuses a style written into the server's HTML. A month
                      with something in it always shows a sliver. */}
                  <svg aria-hidden width={24} height={month.value > 0 ? Math.max(2, Math.round((month.value / most) * TALLEST)) : 0} className={cn("shrink-0 rounded-t-[4px]", month.isSoFar ? STRIPES : "bg-c1a5c48")} />
                </span>
                <span className="pt-1 text-c14">{new Intl.DateTimeFormat(locale, { month: "short", timeZone: "UTC" }).format(new Date(`${month.from}T00:00:00Z`))}</span>
                <span className="h-5 text-c12 text-c5b6b80">{month.isSoFar && metricsContent.soFar}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
