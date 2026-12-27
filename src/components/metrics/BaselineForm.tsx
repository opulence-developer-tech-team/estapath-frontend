"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { baselineApi } from "@/constants/metrics";
import { BASELINE_LABELS, metricsContent } from "@/resources/metrics";
import { placeholders } from "@/resources/placeholders";
import { BaselineFormProps } from "@/types/metrics";
import { formText } from "@/utils/auth";
import { BaselineField, ButtonVariant, HttpMethod } from "@/utils/enum";
import { BASELINE_MONEY, hoursToMinutes, minutesToHours } from "@/utils/metrics";
import { fromMinorUnits, toMinorUnits } from "@/utils/money";

const GROUPS: [string, BaselineField[]][] = [
  [
    metricsContent.earlierSales,
    [
      BaselineField.Enquiries,
      BaselineField.Qualified,
      BaselineField.InspectionsBooked,
      BaselineField.InspectionsCompleted,
      BaselineField.Purchases,
      BaselineField.AvgFirstContactMinutes,
      BaselineField.OverdueFollowUps,
    ],
  ],
  [metricsContent.earlierCollections, [BaselineField.Collections, BaselineField.Outstanding, BaselineField.Overdue, BaselineField.PaidAfterReminder]],
];
const isMoney = (field: BaselineField) => BASELINE_MONEY.includes(field);
const isTime = (field: BaselineField) => field === BaselineField.AvgFirstContactMinutes;

// One month's figures. An empty box is "not known" and is sent as null, so a
// figure is taken away by emptying it.
export default function BaselineForm({ data, month, person, onSaved, onReload }: BaselineFormProps) {
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const [isBehind, setIsBehind] = useState(false);
  const saved = data.baselines.find((baseline) => baseline.month === month);

  const shown = (field: BaselineField) => {
    const value = saved?.metrics[field];
    if (value === undefined) return "";
    return isMoney(field) ? fromMinorUnits(value, data.currency) : isTime(field) ? minutesToHours(value) : String(value);
  };
  const read = (field: BaselineField, text: string) => {
    if (isMoney(field)) return toMinorUnits(text, data.currency);
    if (isTime(field)) return hoursToMinutes(text);
    const whole = text.replace(/[\s,]/g, "");
    return /^\d+$/.test(whole) ? Number(whole) : null;
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const metrics: Partial<Record<BaselineField, number | null>> = {};
    for (const field of Object.values(BaselineField)) {
      const text = formText(form, field);
      metrics[field] = text ? read(field, text) : null;
      if (text && metrics[field] === null) {
        setError((isMoney(field) ? metricsContent.earlierAmount : isTime(field) ? metricsContent.earlierHours : metricsContent.earlierWhole)(BASELINE_LABELS[field]));
        return;
      }
    }
    if (!saved && Object.values(metrics).every((value) => value === null)) {
      setError(metricsContent.earlierNothing);
      return;
    }
    sendHttpRequest({
      requestConfig: { url: baselineApi(month), method: HttpMethod.Put, body: { userId: person ?? null, version: saved?.version ?? 0, metrics } },
      successRes: onSaved,
      errorRes: (res) => setIsBehind(res.status === 409),
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      {GROUPS.map(([title, fields]) => (
        <fieldset key={title} className="flex min-w-0 flex-col gap-5">
          <legend className="mb-3 text-c16 font-inter-700 text-c0f172a">{title}</legend>
          {fields.some(isMoney) && <p className="text-c14 text-c5b6b80">{metricsContent.earlierMoney(data.currency)}</p>}
          <div className="grid items-end gap-5 sm:grid-cols-2">
            {fields.map((field) => (
              <Input
                key={field}
                label={BASELINE_LABELS[field]}
                name={field}
                defaultValue={shown(field)}
                placeholder={isMoney(field) ? placeholders.monthMoney : isTime(field) ? placeholders.hours : placeholders.monthCount}
                inputMode={isMoney(field) || isTime(field) ? "decimal" : "numeric"}
                maxLength={30}
                autoComplete="off"
              />
            ))}
          </div>
        </fieldset>
      ))}
      <FormError message={error} />
      {isBehind && error && (
        <Button type="button" variant={ButtonVariant.Secondary} onClick={onReload}>
          {metricsContent.earlierReload}
        </Button>
      )}
      <Button type="submit" isLoading={isLoading}>
        {metricsContent.earlierSave}
      </Button>
    </form>
  );
}
