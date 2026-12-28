"use client";

import { SubmitEvent } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Sheet from "@/components/shared/Sheet";
import { useHttp } from "@/hooks/useHttp";
import { GROUP_DAY_LIMITS, groupDayApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { formText } from "@/utils/auth";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

interface CancelDaySheetProps {
  dayId: string;
  open: boolean;
  coming: number;
  onClose: () => void;
  onCancelled: () => void;
}

// Calling a group day off, with the reason: everyone coming is cancelled.
export default function CancelDaySheet({ dayId, open, coming, onClose, onCancelled }: CancelDaySheetProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendHttpRequest({ requestConfig: { url: `${groupDayApi(dayId)}/cancel`, method: HttpMethod.Post, body: { reason: formText(new FormData(event.currentTarget), "reason") } }, successRes: onCancelled });
  };
  return (
    <Sheet title={groupDaysContent.cancelTitle} open={open} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <p className="text-c16 text-c334155">{groupDaysContent.cancelHint(coming)}</p>
        <FormError message={error} />
        <Input label={groupDaysContent.cancelReason} placeholder={placeholders.groupDayCancelReason} name="reason" maxLength={GROUP_DAY_LIMITS.reason} autoComplete="off" required />
        <Button type="submit" variant={ButtonVariant.Danger} isLoading={isLoading}>
          {groupDaysContent.confirmCancel}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onClose}>
          {groupDaysContent.keepDay}
        </Button>
      </form>
    </Sheet>
  );
}
