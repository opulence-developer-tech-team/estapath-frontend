"use client";

import { SubmitEvent, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { ESTATE_API } from "@/constants/estate";
import { GROUP_DAY_LIMITS, GROUP_DAYS_API, groupDayApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { PublicEstate } from "@/types/estate";
import { GroupDay, GroupDayFormProps } from "@/types/groupDay";
import { formText } from "@/utils/auth";
import { EstateStatus, HttpMethod } from "@/utils/enum";
import { fromZonedInput, toZonedInput } from "@/utils/format";
import { withSaved } from "@/utils/options";

// Plan a group day, or change one: when, where to meet, who is in charge and
// how many seats. The estate never changes: that is another day.
export default function GroupDayForm({ day, onSaved }: GroupDayFormProps) {
  const zone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const timezone = day?.timezone ?? zone;
  const save = useHttp();
  const { sendHttpRequest: readEstates, error: estatesError } = useHttp();
  const { options: team, error: teamError } = useTeamOptions(true);
  // Kept here: the team comes later than the form.
  const [inCharge, setInCharge] = useState(day?.inCharge.id ?? "");
  const [estates, setEstates] = useState<PublicEstate[]>([]);

  useEffect(() => {
    if (day) return;
    readEstates({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates((res.data.data.estates as PublicEstate[]).filter((estate) => estate.status === EstateStatus.Active)),
    });
  }, [readEstates, day]);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [local, seats] = [formText(form, "startsAt"), formText(form, "seats")];
    save.sendHttpRequest({
      requestConfig: {
        url: day ? groupDayApi(day.id) : GROUP_DAYS_API,
        method: day ? HttpMethod.Patch : HttpMethod.Post,
        body: {
          ...(day ? { version: day.version } : { estateId: formText(form, "estateId") || undefined }),
          startsAt: (local && fromZonedInput(local, timezone)) || undefined,
          meetingPoint: formText(form, "meetingPoint"),
          inChargeUserId: inCharge || undefined,
          seats: seats ? Number(seats) : null,
          note: formText(form, "note"),
        },
      },
      successRes: (res) => onSaved(res.data.data.day as GroupDay),
    });
  };

  const choose = { value: "", label: groupDaysContent.choose };
  return (
    <form onSubmit={submit} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <FormError message={save.error ?? estatesError ?? teamError} />
      {!day && <Select label={groupDaysContent.estate} name="estateId" options={[choose, ...estates.map((estate) => ({ value: estate.id, label: estate.name }))]} />}
      <Input label={groupDaysContent.when} hint={groupDaysContent.whenHint(timezone)} name="startsAt" type="datetime-local" defaultValue={day ? toZonedInput(day.startsAt, timezone) : ""} required />
      <Input label={groupDaysContent.meetingPoint} placeholder={placeholders.meetingPoint} name="meetingPoint" maxLength={GROUP_DAY_LIMITS.meetingPoint} defaultValue={day?.meetingPoint} autoComplete="off" required />
      <Select
        label={groupDaysContent.inCharge}
        name="inChargeUserId"
        value={inCharge}
        onChange={(event) => setInCharge(event.target.value)}
        options={[choose, ...withSaved(team ?? [], day && { value: day.inCharge.id, label: day.inCharge.name })]}
      />
      <Input
        label={groupDaysContent.seatsLabel}
        hint={groupDaysContent.seatsHint}
        placeholder={placeholders.seats}
        name="seats"
        type="number"
        inputMode="numeric"
        min={1}
        max={GROUP_DAY_LIMITS.seats}
        defaultValue={day?.seats}
        className="tabular-nums"
      />
      <TextArea label={groupDaysContent.note} placeholder={placeholders.groupDayNote} name="note" rows={2} maxLength={GROUP_DAY_LIMITS.note} defaultValue={day?.note} />
      <Button type="submit" className="sm:self-start" isLoading={save.isLoading}>
        {day ? groupDaysContent.saveChange : groupDaysContent.save}
      </Button>
    </form>
  );
}
