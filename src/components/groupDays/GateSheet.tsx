"use client";

import { SubmitEvent } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Select from "@/components/shared/Select";
import Sheet from "@/components/shared/Sheet";
import { useHttp } from "@/hooks/useHttp";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { groupDayApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { DaySheetProps } from "@/types/groupDay";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

// "Can mark everyone", for one person on this day only (17 §B3). Off until an
// Owner/Admin turns it on.
export default function GateSheet({ data, open, onClose, onDone }: DaySheetProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const { options: team, error: teamError } = useTeamOptions(open);
  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const userId = formText(new FormData(event.currentTarget), "userId") || null;
    sendHttpRequest({
      requestConfig: { url: `${groupDayApi(data.day.id)}/gate`, method: HttpMethod.Patch, body: { userId } },
      successRes: () => onDone(userId ? groupDaysContent.gateOn : groupDaysContent.gateOff),
    });
  };
  return (
    <Sheet title={groupDaysContent.gate} open={open} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <p className="text-c16 text-c334155">{groupDaysContent.gateHint}</p>
        <FormError message={error ?? teamError} />
        <Select key={team ? "team" : "waiting"} label={groupDaysContent.gate} name="userId" defaultValue={data.gate?.id ?? ""} options={[{ value: "", label: groupDaysContent.gateNobody }, ...(team ?? [])]} />
        <Button type="submit" isLoading={isLoading} disabled={!team}>
          {groupDaysContent.gateSave}
        </Button>
      </form>
    </Sheet>
  );
}
