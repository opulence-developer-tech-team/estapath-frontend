"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import Change from "@/components/metrics/Change";
import Definition from "@/components/metrics/Definition";
import { METRICS } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { MetricCardProps } from "@/types/metrics";
import { FigureUnit } from "@/utils/enum";
import { writeFigure } from "@/utils/metrics";
import { cn } from "@/lib/utils";

export const CARD = "rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card";

// One figure: its name, the number (a link to the records behind it), and how
// it compares. Large amounts take the full width and never break in the middle.
export default function MetricCard({ metric, figure, earlierName, monthName, currency, unit = FigureUnit.Count, href, wide, children }: MetricCardProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const value = writeFigure(figure.value ?? 0, unit, currency, locale);
  const { label } = METRICS[metric];
  const number = "text-c24 font-inter-700 tabular-nums whitespace-nowrap";
  return (
    <li className={cn(CARD, "flex min-w-0 flex-col gap-1", wide && "col-span-2 md:col-span-3 xl:col-span-1")} data-metric={metric}>
      <div className="flex items-start justify-between gap-1">
        <h3 className="min-w-0 text-c14 font-inter-600 text-c334155">{label}</h3>
        <Definition metric={metric} />
      </div>
      {href && figure.value ? (
        <Link href={href} aria-label={`${label}: ${value}`} className={cn(number, "-mx-2 flex min-h-12 items-center self-start rounded-c10 px-2 text-c1a5c48 underline decoration-c7c8ba1 decoration-1 underline-offset-4 hover:bg-cf1f5f9")}>
          {value}
        </Link>
      ) : (
        <p className={cn(number, "flex min-h-12 items-center text-c0f172a")}>{value}</p>
      )}
      <Change metric={metric} figure={figure} unit={unit} earlierName={earlierName} monthName={monthName} currency={currency} />
      {children}
    </li>
  );
}
