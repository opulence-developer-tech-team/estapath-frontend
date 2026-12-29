"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";
import { RootState } from "@/store/redux";
import { PauseRemindersProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { addDaysToDate, formatDateInZone, fromZonedInput, todayInZone } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

const REASON_MAX = 140;

// Reminders stop until a day comes, with the reason (15 §5.3): the buyer is
// travelling, or has agreed another date.
export default function PauseReminders({ buyer, onChange }: PauseRemindersProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const [open, setOpen] = useState(false);
  const { paymentRemindersPausedUntil: until, pauseReason } = buyer;

  const save = (paymentRemindersPausedUntil: string | null, reason?: string) =>
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/switches`, method: HttpMethod.Patch, body: { paymentRemindersPausedUntil, ...(reason !== undefined && { pauseReason: reason }) } },
      successRes: (res) => {
        setOpen(false);
        onChange(res.data.data.buyer as PublicBuyer);
      },
    });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = formText(form, "pausedUntil");
    const reason = formText(form, "pauseReason");
    if (!date || date <= todayInZone(timezone)) return setError(buyersContent.pauseDateMissing);
    if (!reason) return setError(buyersContent.pauseReasonMissing);
    void save(fromZonedInput(`${date}T00:00`, timezone), reason);
  };

  if (until) {
    return (
      <div className="flex flex-col items-start gap-2 pb-3">
        <p className="text-c14 text-c334155">{buyersContent.pausedUntil(formatDateInZone(until, timezone, organization?.locale), pauseReason)}</p>
        <FormError message={error} />
        <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={() => void save(null)}>
          {buyersContent.liftPause}
        </Button>
      </div>
    );
  }
  if (!open) {
    return (
      <div className="pb-3">
        <Button variant={ButtonVariant.Secondary} onClick={() => setOpen(true)}>
          {buyersContent.pauseReminders}
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 pb-3" noValidate>
      <FormError message={error} />
      <Input label={buyersContent.pauseUntil} name="pausedUntil" type="date" min={addDaysToDate(todayInZone(timezone), 1)} />
      <Input label={buyersContent.pauseReason} name="pauseReason" placeholder={buyerPlaceholders.pauseReason} maxLength={REASON_MAX} autoComplete="off" />
      <div className="flex gap-3">
        <Button type="submit" isLoading={isLoading}>
          {buyersContent.pauseSave}
        </Button>
        <Button type="button" variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => setOpen(false)}>
          {buyersContent.cancel}
        </Button>
      </div>
    </form>
  );
}
