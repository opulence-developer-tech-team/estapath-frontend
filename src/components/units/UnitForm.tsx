"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API, unitApi } from "@/constants/estate";
import { sharedContent } from "@/resources/shared";
import { sizeUnitLabel, UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { UnitFormProps } from "@/types/unit";
import { formText } from "@/utils/auth";
import { fromMinorUnits, toMinorUnits } from "@/utils/money";
import { ButtonVariant, HttpMethod, UnitType } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import HouseFields from "@/components/units/HouseFields";
import { houseFromDraft, HouseProblem, houseToDraft } from "@/utils/house";

const TYPES = Object.values(UnitType).map((type) => ({ value: type, label: UNIT_TYPE_LABELS[type] }));

// Add a plot or unit to the estate, or edit one (when `unit` is given).
// The price is typed in the main currency unit and sent as minor units.
export default function UnitForm({ estateId, market, unit, onSaved, onCancel }: UnitFormProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [priceError, setPriceError] = useState<string | null>(null);
  const [type, setType] = useState<UnitType>(unit?.type ?? UnitType.Plot);
  const [house, setHouse] = useState(() => houseToDraft(unit?.house));
  const sizeUnits = market.sizeUnits.map((code) => ({ value: code, label: sizeUnitLabel(code) }));

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const priceMinor = toMinorUnits(formText(form, "price"), market.currency);
    if (priceMinor === null) {
      setPriceError(unitsContent.badPrice);
      return;
    }
    const details = houseFromDraft(type, house);
    if ("problem" in details) {
      setPriceError(details.problem === HouseProblem.BadNumber ? unitsContent.house.badNumber : unitsContent.house.needsCompletion);
      return;
    }
    setPriceError(null);
    const fields = {
      label: formText(form, "label"),
      type,
      size: { value: Number(formText(form, "sizeValue")), unit: formText(form, "sizeUnit") },
      priceMinor,
      ...details,
    };
    sendHttpRequest({
      requestConfig: unit
        ? { url: unitApi(unit.id), method: HttpMethod.Patch, body: fields }
        : { url: ESTATE_API.UNITS, method: HttpMethod.Post, body: { estateId, ...fields } },
      successRes: onSaved,
    });
  };

  const title = unit ? unitsContent.editTitle(unit.label) : unitsContent.addTitle;

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={title}
      className="flex flex-col gap-5 rounded-c12 border border-c1a5c48 bg-cffffff p-4 shadow-card sm:p-6"
      noValidate
    >
      <h3 className="text-c18 font-inter-700 text-c0f172a">{title}</h3>
      <FormError message={priceError ?? error} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input label={unitsContent.label} placeholder={placeholders.unitLabel} name="label" defaultValue={unit?.label} hint={unitsContent.labelHint} required maxLength={40} autoComplete="off" />
        <Select label={unitsContent.type} name="type" value={type} onChange={(event) => setType(event.target.value as UnitType)} options={TYPES} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Input label={unitsContent.size} placeholder={placeholders.size} name="sizeValue" type="number" inputMode="decimal" min="0" step="any" defaultValue={unit?.size.value} required />
        <Select label={unitsContent.sizeUnit} name="sizeUnit" defaultValue={unit?.size.unit ?? market.sizeUnits[0]} options={sizeUnits} />
      </div>
      <Input
        label={unitsContent.price(market.currency)} placeholder={placeholders.price}
        name="price"
        inputMode="decimal"
        autoComplete="off"
        className="tabular-nums"
        defaultValue={unit ? fromMinorUnits(unit.priceMinor, unit.currency) : undefined}
        hint={unitsContent.priceHint}
        required
      />
      <HouseFields unitType={type} value={house} onChange={setHouse} />
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button type="submit" isLoading={isLoading}>
          {unit ? sharedContent.save : unitsContent.save}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
          {unitsContent.cancel}
        </Button>
      </div>
    </form>
  );
}
