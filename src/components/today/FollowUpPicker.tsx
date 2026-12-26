"use client";

import { useId } from "react";
import { useSelector } from "react-redux";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { FOLLOW_UP_VALUE, NEXT_ACTION_MAX } from "@/constants/today";
import { placeholders } from "@/resources/placeholders";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { FollowUpPickerProps } from "@/types/today";
import { suggestedDay } from "@/utils/followUp";
import { formatShortDay, todayInZone } from "@/utils/format";
import { FollowUpChoice } from "@/utils/enum";
import { cn } from "@/lib/utils";

// The next follow-up: one is always chosen already. A follow-up set for a
// later day is the first choice and stays unless another is tapped (3.4).
export default function FollowUpPicker({ state }: FollowUpPickerProps) {
  const { followUp, value } = state;
  const organization = useSelector((root: RootState) => root.auth.organization);
  const locale = organization?.locale;
  const timezone = organization?.timezone ?? "UTC";
  const name = useId();
  const { current, suggested, days, chosen } = followUp;
  const day = (date: string) => formatShortDay(date, locale);

  const options = [
    ...(chosen === FollowUpChoice.Keep && current
      ? [{ value: FOLLOW_UP_VALUE.Keep as string, label: current.nextActionAt ? todayContent.keep(day(todayInZone(timezone, new Date(current.nextActionAt))), current.nextAction) : todayContent.keepNoDate(current.nextAction) }]
      : []),
    ...(suggested && !days.some((item) => item.date === suggested.date) ? [{ value: suggested.date, label: todayContent.suggested(day(suggested.date)) }] : []),
    ...days.map((item) => ({ value: item.date, label: suggestedDay(item, todayInZone(timezone), locale) })),
    { value: FOLLOW_UP_VALUE.Pick as string, label: todayContent.pickDate },
    { value: FOLLOW_UP_VALUE.None as string, label: todayContent.noFollowUp },
    // Two choices can fall on one day (a Sunday moves to Monday).
  ].filter((option, index, all) => all.findIndex((other) => other.value === option.value) === index);
  const writes = value !== FOLLOW_UP_VALUE.Keep && value !== FOLLOW_UP_VALUE.None;

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-2 text-c14 font-inter-600 text-c0f172a">{todayContent.nextFollowUp}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "inline-flex min-h-12 max-w-full cursor-pointer items-center rounded-c12 border px-4 py-2 text-c14 font-inter-600 has-focus-visible:ring-4 has-focus-visible:ring-ce6f0ec",
              value === option.value ? "border-c1a5c48 bg-ce6f0ec text-c1a5c48" : "border-ce2e8f0 bg-cffffff text-c334155"
            )}
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => state.setValue(option.value)} className="sr-only" />
            <span className="min-w-0 break-words">{option.label}</span>
          </label>
        ))}
      </div>
      {value === FOLLOW_UP_VALUE.Pick && (
        <Input label={todayContent.date} type="date" min={todayInZone(timezone)} value={state.picked} onChange={(event) => state.setPicked(event.target.value)} />
      )}
      {writes && (
        <Input label={todayContent.what} placeholder={placeholders.nextStep} value={state.words} maxLength={NEXT_ACTION_MAX} autoComplete="off" onChange={(event) => state.setWords(event.target.value)} />
      )}
      <FormError message={state.error} />
    </fieldset>
  );
}
