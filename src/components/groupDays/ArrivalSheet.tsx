"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import Sheet from "@/components/shared/Sheet";
import { useHttp } from "@/hooks/useHttp";
import { usePhoneExample } from "@/hooks/usePhoneExample";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { GROUP_DAY_LIMITS, groupDayArrivalsApi } from "@/constants/groupDay";
import { MANUAL_SOURCES, SOURCE_LABELS } from "@/resources/buyers";
import { groupDaysContent } from "@/resources/groupDays";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { DaySheetProps, FoundAtGate } from "@/types/groupDay";
import { formText } from "@/utils/auth";
import { BuyerSource, ButtonVariant, HttpMethod, Role } from "@/utils/enum";
import { GateFound } from "@/utils/paperEnum";

const GUESTS = Array.from({ length: GROUP_DAY_LIMITS.guests + 1 }, (_, count) => ({ value: String(count), label: String(count) }));

// Somebody who isn't on the list (17 §B2): their number first, then what
// Estapath knows. Another rep's buyer is never named without the gate list.
function Arrival({ data, onDone }: DaySheetProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const phoneExample = usePhoneExample();
  const { options: team } = useTeamOptions(isOwner);
  const look = useHttp();
  const save = useHttp();
  const [phone, setPhone] = useState("");
  const [found, setFound] = useState<FoundAtGate | null>(null);
  const url = groupDayArrivalsApi(data.day.id);

  const find = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    look.sendHttpRequest({ requestConfig: { url: `${url}/find`, method: HttpMethod.Post, body: { phone } }, successRes: (res) => setFound(res.data.data as FoundAtGate) });
  };
  const add = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const who = found!.buyer
      ? { buyerId: found!.buyer.id }
      : { phone, name: formText(form, "name"), source: formText(form, "source"), ...(isOwner && { assignedUserId: formText(form, "assignedUserId") || null }) };
    save.sendHttpRequest({
      requestConfig: { url, method: HttpMethod.Post, body: { ...who, guests: Number(formText(form, "guests")) } },
      successRes: (res) => onDone(groupDaysContent.arrivedSaved(res.data.data.buyer.name as string)),
    });
  };

  if (!found) {
    return (
      <form onSubmit={find} className="flex flex-col gap-4" noValidate>
        <p className="text-c16 text-c334155">{groupDaysContent.arrivalHint}</p>
        <FormError message={look.error} />
        <Input label={groupDaysContent.phone} placeholder={placeholders.phone(phoneExample)} type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={(event) => setPhone(event.target.value)} required />
        <Button type="submit" isLoading={look.isLoading}>
          {groupDaysContent.look}
        </Button>
      </form>
    );
  }

  const isNew = found.found === GateFound.New;
  const canAdd = isNew || found.found === GateFound.Known;
  const line = {
    [GateFound.New]: groupDaysContent.isNew,
    [GateFound.Known]: groupDaysContent.known(found.buyer?.name ?? ""),
    [GateFound.OnTheList]: groupDaysContent.onTheList(found.buyer?.name ?? ""),
    [GateFound.Taken]: groupDaysContent.taken(found.assignedTo),
  }[found.found];
  return (
    <form onSubmit={add} className="flex flex-col gap-4" noValidate>
      <p role="status" className="text-c16 wrap-break-word text-c334155">
        {line}
      </p>
      <FormError message={save.error} />
      {isNew && (
        <>
          <Input label={groupDaysContent.name} placeholder={placeholders.gateName} name="name" autoComplete="off" required />
          {/* Never fixed to Walk-in: the advert that brought them would be lost (correction 11). */}
          <Select label={groupDaysContent.heard} name="source" defaultValue={BuyerSource.WalkIn} options={MANUAL_SOURCES.map((value) => ({ value, label: SOURCE_LABELS[value] }))} />
          {isOwner && <Select key={team ? "team" : "waiting"} label={groupDaysContent.rep} name="assignedUserId" options={[{ value: "", label: groupDaysContent.noRep }, ...(team ?? [])]} />}
        </>
      )}
      {canAdd && (
        <>
          <Select label={groupDaysContent.guests} name="guests" options={GUESTS} />
          <Button type="submit" isLoading={save.isLoading} className="h-auto min-h-12 py-2">
            {isNew ? groupDaysContent.addNew : groupDaysContent.addKnown(found.buyer!.name)}
          </Button>
        </>
      )}
      <Button variant={ButtonVariant.Secondary} onClick={() => setFound(null)}>
        {groupDaysContent.otherNumber}
      </Button>
    </form>
  );
}

export default function ArrivalSheet(props: DaySheetProps) {
  return (
    <Sheet title={groupDaysContent.arrival} open={props.open} onClose={props.onClose}>
      <Arrival {...props} />
    </Sheet>
  );
}
