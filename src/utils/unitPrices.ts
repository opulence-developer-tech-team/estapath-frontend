import { PublicUnit } from "@/types/unit";
import { UnitStatus } from "@/utils/enum";

// The rule of the single edit: a sold or allocated plot keeps its price.
export const canChangePrice = (unit: Pick<PublicUnit, "status">) => unit.status === UnitStatus.Available || unit.status === UnitStatus.Reserved;

// Plots by the price they have now, the biggest group first.
export const byPrice = <Unit extends Pick<PublicUnit, "priceMinor">>(units: Unit[]) => {
  const groups = new Map<number, Unit[]>();
  for (const unit of units) groups.set(unit.priceMinor, [...(groups.get(unit.priceMinor) ?? []), unit]);
  return [...groups].map(([priceMinor, all]) => ({ priceMinor, units: all })).sort((a, b) => b.units.length - a.units.length || a.priceMinor - b.priceMinor);
};
