"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { FOLLOW_UP_TIME, NEXT_ACTION_MAX } from "@/constants/today";
import { placeholders } from "@/resources/placeholders";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { RowSheetProps } from "@/types/today";
import { suggestedDay } from "@/utils/followUp";
import { fromZonedInput, todayInZone } from "@/utils/format";
import { ButtonVariant, DailyAction, HttpMethod, MessageResponse } from "@/utils/enum";

// "Later", "Set next step" and "Choose a date to look again": tapping a day
// saves it, so putting a row off is two taps (15 §4.4, §12.1).
export default function LaterSheet({ row, data, onDone, onStale }: RowSheetProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, isLoading, error } = useHttp();
  const { current, suggested, days } = data.followUp;
  const [words, setWords] = useState(current?.nextAction ?? suggested?.nextAction ?? "");
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState("");
  const [missing, setMissing] = useState<string | null>(null);

  const save = (at: string | null) => {
    setMissing(null);
    if (!words.trim()) return setMissing(todayContent.whatMissing);
    if (!at) return setMissing(todayContent.dateMissing);
    sendHttpRequest({
      requestConfig: {
        url: `${buyerApi(row.buyer.id)}/next-action`,
        method: HttpMethod.Patch,
        body: { nextAction: words.trim(), nextActionAt: at, seen: { nextAction: current?.nextAction ?? null, nextActionAt: current?.nextActionAt ?? null } },
      },
      successRes: () => onDone((row.action === DailyAction.SetNextStep ? todayContent.stepSaved : todayContent.laterSaved)(row.buyer.name)),
      errorRes: (response) => {
        if (response.data?.message === MessageResponse.FollowUpChanged) onStale();
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Input label={todayContent.what} placeholder={placeholders.nextStep} value={words} maxLength={NEXT_ACTION_MAX} autoComplete="off" onChange={(event) => setWords(event.target.value)} />
      <p className="text-c14 text-c5b6b80">{todayContent.tapDay}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {days.map((day) => (
          <Button key={day.when} variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => save(day.at)}>
            {suggestedDay(day, todayInZone(organization?.timezone ?? "UTC"), organization?.locale)}
          </Button>
        ))}
        {!picking && (
          <Button variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => setPicking(true)}>
            {todayContent.pickDate}
          </Button>
        )}
      </div>
      {picking && (
        <>
          <Input label={todayContent.date} type="date" min={todayInZone(timezone)} value={picked} onChange={(event) => setPicked(event.target.value)} />
          <Button isLoading={isLoading} onClick={() => save(picked >= todayInZone(timezone) ? fromZonedInput(`${picked}T${FOLLOW_UP_TIME}`, timezone) : null)}>
            {todayContent.save}
          </Button>
        </>
      )}
      <FormError message={missing ?? error} />
    </div>
  );
}
