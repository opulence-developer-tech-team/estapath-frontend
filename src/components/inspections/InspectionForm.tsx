"use client";

import { SubmitEvent, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { ESTATE_API } from "@/constants/estate";
import { INSPECTION_API, inspectionApi } from "@/constants/inspection";
import { inspectionsContent } from "@/resources/inspections";
import { INSPECTION_TYPE_LABELS, inspectionCardContent } from "@/resources/inspectionsCard";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { PublicEstate } from "@/types/estate";
import { InspectionFormProps, PublicInspection } from "@/types/inspection";
import { PublicUnit } from "@/types/unit";
import { formText } from "@/utils/auth";
import { withSaved } from "@/utils/options";
import { fromZonedInput, fullName, toZonedInput } from "@/utils/format";
import { ButtonVariant, EstateStatus, HttpMethod, InspectionType, MessageResponse, Role } from "@/utils/enum";

// Book an inspection, or change one still to come: estate, optional plot,
// site visit or video tour, and when (in the company's time zone).
export default function InspectionForm({ buyer, inspection, onDone, onCancel }: InspectionFormProps) {
  const user = useSelector((state: RootState) => state.auth.user);
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const isOwner = user?.role === Role.OwnerAdmin;
  const { sendHttpRequest, isLoading, error } = useHttp();
  const { sendHttpRequest: sendEstatesRequest } = useHttp();
  const { sendHttpRequest: sendUnitsRequest } = useHttp();
  const { options: team } = useTeamOptions(isOwner);
  const [estates, setEstates] = useState<PublicEstate[]>([]);
  const [estateId, setEstateId] = useState(inspection?.estate.id ?? "");
  // Kept here, not only in the dropdowns: their lists come later, and a list
  // that comes later would show, and save, somebody or something else.
  const [unitId, setUnitId] = useState(inspection?.unit?.id ?? "");
  const [handledBy, setHandledBy] = useState(inspection?.handledBy?.id ?? buyer.assignedUser?.id ?? user?.id ?? "");
  const [units, setUnits] = useState<PublicUnit[]>([]);

  useEffect(() => {
    sendEstatesRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates((res.data.data.estates as PublicEstate[]).filter((estate) => estate.status === EstateStatus.Active)),
    });
  }, [sendEstatesRequest]);

  // Only the units of the estate chosen last: changing the estate quickly on
  // a slow connection could otherwise show the previous estate's units.
  const latestUnits = useRef(0);
  useEffect(() => {
    if (!estateId) return;
    const request = ++latestUnits.current;
    sendUnitsRequest({
      requestConfig: { url: ESTATE_API.UNITS, method: HttpMethod.Get, params: { estateId } },
      successRes: (res) => {
        if (request === latestUnits.current) setUnits(res.data.data.units as PublicUnit[]);
      },
    });
  }, [sendUnitsRequest, estateId]);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const local = formText(form, "scheduledAt");
    const body = {
      ...(!inspection && { buyerId: buyer.id }),
      estateId,
      unitId: unitId || null,
      type: formText(form, "type"),
      scheduledAt: local ? fromZonedInput(local, timezone) : undefined,
      ...(isOwner && { handledByUserId: handledBy || null }),
    };
    // A visit on a group day leaves it when its time or place changes: the
    // server asks first (17 §B5).
    const send = (leaveDay?: boolean) =>
      sendHttpRequest({
        requestConfig: { url: inspection ? inspectionApi(inspection.id) : INSPECTION_API.INSPECTIONS, method: inspection ? HttpMethod.Patch : HttpMethod.Post, body: { ...body, ...(leaveDay && { leaveDay }) } },
        successRes: (res) => onDone(res.data.data.inspection as PublicInspection, res.data.data.buyer as PublicBuyer | undefined),
        errorRes: (res) => {
          if (res.data?.message !== MessageResponse.OnGroupDay) return;
          if (window.confirm(inspectionsContent.leaveDay)) window.setTimeout(() => send(true));
          return false;
        },
      });
    send();
  };

  const estateUnits = estateId ? units.filter((unit) => unit.estateId === estateId) : [];
  const unitOptions = withSaved(
    estateUnits.map((unit) => ({ value: unit.id, label: unit.label })),
    estateId === inspection?.estate.id && inspection?.unit ? { value: inspection.unit.id, label: inspection.unit.label } : undefined
  );
  const chosen = inspection?.handledBy ?? buyer.assignedUser ?? (user && { id: user.id, name: fullName(user) });

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={inspectionsContent.estate}
          name="estateId"
          value={estateId}
          onChange={(event) => {
            setEstateId(event.target.value);
            setUnitId("");
          }}
          options={[{ value: "", label: inspectionsContent.chooseEstate }, ...estates.map((estate) => ({ value: estate.id, label: estate.name }))]}
        />
        <Select
          label={inspectionsContent.unit}
          name="unitId"
          value={unitId}
          onChange={(event) => setUnitId(event.target.value)}
          disabled={!estateId}
          options={[{ value: "", label: inspectionsContent.anyUnit }, ...unitOptions]}
        />
        <Select
          label={inspectionsContent.type}
          name="type"
          defaultValue={inspection?.type ?? InspectionType.Physical}
          options={Object.values(InspectionType).map((value) => ({ value, label: INSPECTION_TYPE_LABELS[value] }))}
        />
        <Input
          label={inspectionsContent.when}
          hint={inspectionsContent.whenHint(timezone)}
          name="scheduledAt"
          type="datetime-local"
          required
          defaultValue={inspection ? toZonedInput(inspection.scheduledAt, timezone) : ""}
        />
        {isOwner && (
          <Select
            label={inspectionsContent.handledBy}
            name="handledByUserId"
            value={handledBy}
            onChange={(event) => setHandledBy(event.target.value)}
            options={withSaved(team ?? [], chosen ? { value: chosen.id, label: chosen.name } : undefined)}
          />
        )}
      </div>
      <div className="flex gap-3">
        <Button type="submit" isLoading={isLoading}>
          {inspection ? inspectionsContent.saveChange : inspectionsContent.save}
        </Button>
        <Button type="button" variant={ButtonVariant.Secondary} onClick={onCancel}>
          {inspectionCardContent.cancel}
        </Button>
      </div>
    </form>
  );
}
