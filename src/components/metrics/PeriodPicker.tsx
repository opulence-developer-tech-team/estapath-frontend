"use client";

import { FormEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHydrated } from "@/hooks/useHydrated";
import { useIsOwner } from "@/hooks/usePermission";
import { baselinePage, FOR_EVERYONE, NO_REP, performancePage } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { PeriodPickerProps } from "@/types/metrics";
import { ButtonVariant, ComparisonBasis, PeriodChoice } from "@/utils/enum";
import { choiceFor, datesFor, isPartMonth, monthName, periodName } from "@/utils/metrics";

// The dates every section shares, and what they are compared with (16 §3).
export default function PeriodPicker({ section, filters, period }: PeriodPickerProps) {
  const router = useRouter();
  const hydrated = useHydrated();
  const isOwner = useIsOwner();
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const chosen = period ? choiceFor(period.from, period.to, period.today) : filters.from ? PeriodChoice.Custom : PeriodChoice.ThisMonth;
  const [choosing, setChoosing] = useState(false);
  const [from, setFrom] = useState(filters.from ?? period?.from ?? "");
  const [to, setTo] = useState(filters.to ?? period?.to ?? "");
  const [error, setError] = useState<string | null>(null);
  const custom = choosing || chosen === PeriodChoice.Custom;

  const go = (dates: { from?: string; to?: string }) => router.push(performancePage(section, { ...dates, person: filters.person }));
  const choose = (choice: PeriodChoice) => {
    setError(null);
    if (choice === PeriodChoice.Custom) return setChoosing(true);
    setChoosing(false);
    if (period) go(datesFor(choice, period.today));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const problem = !from || !to ? metricsContent.datesMissing : from > to ? metricsContent.datesOrder : period && to > period.today ? metricsContent.datesFuture : null;
    setError(problem);
    if (!problem) go({ from, to });
  };

  const name = (dates: { from: string; to: string }) => periodName(dates.from, dates.to, period!.today, locale);
  // A month before Estapath: the Owner can type its figures, for the company or
  // for one person; nobody types them for "no rep".
  const typedMonth = filters.person === NO_REP || FOR_EVERYONE.includes(section) ? undefined : period?.comparison.baselineMonth;
  const against = () => {
    if (FOR_EVERYONE.includes(section)) return name(period!);
    const month = typedMonth && monthName(typedMonth, period!.today, locale);
    if (period!.comparison.basis === ComparisonBasis.Baseline && month) return (isPartMonth(period!) ? metricsContent.besideTyped : metricsContent.comparedTyped)(name(period!), month);
    if (month) return isOwner ? metricsContent.nothingTyped(name(period!), month) : `${name(period!)}. ${metricsContent.nothingEarlier(month)}`;
    return period!.comparison.basis === ComparisonBasis.None ? `${name(period!)}. ${metricsContent.nothingEarlier(name(period!.comparison))}` : metricsContent.compared(name(period!), name(period!.comparison));
  };
  return (
    <section aria-label={metricsContent.period} className="flex flex-col gap-3">
      <div className="sm:max-w-xs">
        <Select
          label={metricsContent.period}
          value={custom ? PeriodChoice.Custom : chosen}
          disabled={!hydrated || !period}
          onChange={(event) => choose(event.target.value as PeriodChoice)}
          options={Object.values(PeriodChoice).map((value) => ({ value, label: metricsContent.periods[value] }))}
        />
      </div>
      {custom && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Input type="date" label={metricsContent.from} value={from} min="2000-01-01" max={period?.today} onChange={(event) => setFrom(event.target.value)} />
          <Input type="date" label={metricsContent.to} value={to} min="2000-01-01" max={period?.today} onChange={(event) => setTo(event.target.value)} />
          <Button type="submit" variant={ButtonVariant.Secondary}>
            {metricsContent.show}
          </Button>
        </form>
      )}
      <FormError message={error} />
      {period && (
        <p className="flex flex-wrap items-center gap-x-2 text-c14 text-c5b6b80">
          <span>{against()}</span>
          {typedMonth && isOwner && (
            <Link href={baselinePage(typedMonth, section, filters)} className="inline-flex min-h-12 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
              {period.comparison.basis === ComparisonBasis.Baseline ? metricsContent.changeTyped : metricsContent.addTyped}
            </Link>
          )}
        </p>
      )}
    </section>
  );
}
