"use client";

import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { FINISHING_LABELS, HOUSE_TYPE_LABELS, unitsContent } from "@/resources/units";
import { placeholders } from "@/resources/placeholders";
import { HouseFieldsProps } from "@/types/unit";
import { hasHouseDetails } from "@/utils/house";
import { UnitType } from "@/utils/enum";

const content = unitsContent.house;
const choices = (labels: Record<string, string>) => [{ value: "", label: content.notSet }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];

// Bedrooms, bathrooms, house type or floor, finishing and an off-plan
// completion date (11 December). Shown only for houses and apartments.
export default function HouseFields({ unitType, value, onChange }: HouseFieldsProps) {
  if (!hasHouseDetails(unitType)) return null;
  const apartment = unitType === UnitType.Apartment;
  const set = (change: Partial<typeof value>) => onChange({ ...value, ...change });

  return (
    <fieldset className="flex min-w-0 flex-col gap-4 rounded-c12 border border-ce2e8f0 p-4">
      <legend className="px-1 text-c14 font-inter-700 text-c0f172a">{content.legend}</legend>
      <p className="-mt-2 text-c14 text-c5b6b80">{content.hint}</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Input label={content.bedrooms} placeholder={placeholders.bedrooms} name="bedrooms" inputMode="numeric" value={value.bedrooms} onChange={(event) => set({ bedrooms: event.target.value })} className="tabular-nums" autoComplete="off" />
        <Input label={content.bathrooms} placeholder={placeholders.bathrooms} name="bathrooms" inputMode="numeric" value={value.bathrooms} onChange={(event) => set({ bathrooms: event.target.value })} className="tabular-nums" autoComplete="off" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
        {apartment ? (
          <Input label={content.floor} placeholder={placeholders.floor} name="floor" inputMode="numeric" value={value.floor} hint={content.floorHint} onChange={(event) => set({ floor: event.target.value })} className="tabular-nums" autoComplete="off" />
        ) : (
          <Select label={content.houseType} name="houseType" value={value.houseType} onChange={(event) => set({ houseType: event.target.value as typeof value.houseType })} options={choices(HOUSE_TYPE_LABELS)} />
        )}
        <Select label={content.finishing} name="finishing" value={value.finishing} onChange={(event) => set({ finishing: event.target.value as typeof value.finishing })} options={choices(FINISHING_LABELS)} />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-c16 text-c0f172a">
        <input type="checkbox" name="offPlan" checked={value.offPlan} onChange={(event) => set({ offPlan: event.target.checked, ...(!event.target.checked && { expectedCompletion: "" }) })} className="size-5 shrink-0 accent-c1a5c48" />
        {content.offPlan}
      </label>
      {value.offPlan && (
        <Input label={content.expectedCompletion} name="expectedCompletion" type="date" value={value.expectedCompletion} onChange={(event) => set({ expectedCompletion: event.target.value })} className="tabular-nums" required />
      )}
    </fieldset>
  );
}
