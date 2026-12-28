"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Sheet from "@/components/shared/Sheet";
import { useHttp } from "@/hooks/useHttp";
import { groupDayApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { CloseDaySheetProps } from "@/types/groupDay";
import { ButtonVariant, HttpMethod, InspectionStatus } from "@/utils/enum";

// Closing the day (17 §B4): those not marked become "Didn't come", or are left
// for their reps. Other reps' buyers are a number, never names (correction 9).
export default function CloseDaySheet({ data, open, waiting, onClose, onDone }: CloseDaySheetProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const left = data.buyers.filter((row) => row.isOnDay && row.status === InspectionStatus.Scheduled).length;
  const close = (markRest: boolean) =>
    sendHttpRequest({ requestConfig: { url: `${groupDayApi(data.day.id)}/close`, method: HttpMethod.Post, body: { markRest } }, successRes: () => onDone(groupDaysContent.closed) });
  return (
    <Sheet title={groupDaysContent.closeTitle} open={open} onClose={onClose}>
      <p className="text-c16 text-c334155">{left ? groupDaysContent.closeLeft(left) : !data.othersNotMarked && groupDaysContent.closeAll}</p>
      {data.othersNotMarked > 0 && <p className="text-c16 text-c334155">{groupDaysContent.closeOthers(data.othersNotMarked)}</p>}
      {waiting > 0 && <p className="text-c16 text-cb42318">{groupDaysContent.closeWaiting}</p>}
      <FormError message={error} />
      {left > 0 && (
        <Button isLoading={isLoading} disabled={waiting > 0} className="h-auto min-h-12 py-2" onClick={() => close(true)}>
          {groupDaysContent.closeMark(left)}
        </Button>
      )}
      <Button variant={left ? ButtonVariant.Secondary : undefined} isLoading={isLoading} onClick={() => close(false)}>
        {left ? groupDaysContent.closeLeave : groupDaysContent.close}
      </Button>
    </Sheet>
  );
}
