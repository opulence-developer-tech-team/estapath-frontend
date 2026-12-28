"use client";

import { SubmitEvent } from "react";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import Sheet from "@/components/shared/Sheet";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { GROUP_DAY_LIMITS, groupDayBuyerApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { DayBuyerSheetProps } from "@/types/groupDay";
import { formText } from "@/utils/auth";
import { ButtonVariant, HttpMethod, InspectionStatus } from "@/utils/enum";

const GUESTS = Array.from({ length: GROUP_DAY_LIMITS.guests + 1 }, (_, count) => ({ value: String(count), label: String(count) }));

// One buyer on a group day: how many come with them, or not coming any more.
export default function DayBuyerSheet({ dayId, row, onClose, onChanged }: DayBuyerSheetProps) {
  const guests = useHttp();
  const off = useHttp();
  const send = (http: typeof guests, url: string, method: HttpMethod, body: Record<string, unknown>, message: string) => http.sendHttpRequest({ requestConfig: { url, method, body }, successRes: () => onChanged(message) });

  const saveGuests = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(guests, groupDayBuyerApi(dayId, row!.buyer.id), HttpMethod.Patch, { guests: Number(formText(new FormData(event.currentTarget), "guests")) }, groupDaysContent.guestsSaved);
  };
  const takeOff = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(off, `${groupDayBuyerApi(dayId, row!.buyer.id)}/take-off`, HttpMethod.Post, { reason: formText(new FormData(event.currentTarget), "reason") }, groupDaysContent.takenOff);
  };

  return (
    <Sheet title={row?.buyer.name ?? ""} open={Boolean(row)} onClose={onClose}>
      {row && (
        <>
          <ButtonLink href={buyerPage(row.buyer.id)} variant={ButtonVariant.Secondary}>
            {groupDaysContent.openBuyer}
          </ButtonLink>
          <form onSubmit={saveGuests} className="flex flex-col gap-3 border-t border-cf1f5f9 pt-4">
            <FormError message={guests.error} />
            <Select label={groupDaysContent.guests} name="guests" defaultValue={String(row.guests)} options={GUESTS} />
            <Button type="submit" isLoading={guests.isLoading}>
              {groupDaysContent.saveGuests}
            </Button>
          </form>
          {row.status === InspectionStatus.Scheduled && (
            <form onSubmit={takeOff} className="flex flex-col gap-3 border-t border-cf1f5f9 pt-4">
              <h3 className="text-c16 font-inter-700 text-c0f172a">{groupDaysContent.takeOffTitle}</h3>
              <p className="text-c14 text-c5b6b80">{groupDaysContent.takeOffHint}</p>
              <FormError message={off.error} />
              <Input label={groupDaysContent.takeOffReason} placeholder={placeholders.takeOffReason} name="reason" maxLength={GROUP_DAY_LIMITS.reason} autoComplete="off" />
              <Button type="submit" variant={ButtonVariant.Danger} isLoading={off.isLoading}>
                {groupDaysContent.takeOff}
              </Button>
            </form>
          )}
        </>
      )}
    </Sheet>
  );
}
