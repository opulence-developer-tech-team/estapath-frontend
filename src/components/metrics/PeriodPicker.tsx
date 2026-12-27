"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHydrated } from "@/hooks/useHydrated";
import { FOR_EVERYONE, performancePage } from "@/constants/metrics";
import { metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { PeriodPickerProps } from "@/types/metrics";
import { ButtonVariant, ComparisonBasis, PeriodChoice } from "@/utils/enum";
import { choiceFor, datesFor, periodName } from "@/utils/metrics";

// The dates every section shares, and what they are compared with (16 §3).
export default function PeriodPicker({ section, filters, period }: PeriodPickerProps) {
  const router = useRouter();
  const hydrated = useHydrated();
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
        <p className="text-c14 text-c5b6b80">
          {FOR_EVERYONE.includes(section)
            ? name(period)
            : period.comparison.basis === ComparisonBasis.None
            ? `${name(period)}. ${metricsContent.nothingEarlier(name(period.comparison))}`
            : metricsContent.compared(name(period), name(period.comparison))}
        </p>
      )}
    </section>
  );
}
