import Button from "@/components/shared/Button";
import StatusBadge from "@/components/shared/StatusBadge";
import { sizeUnitLabel, UNIT_STATUS_LABELS, UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { UnitRowProps } from "@/types/unit";
import { formatMoney } from "@/utils/money";
import { BadgeTone, ButtonVariant, UnitStatus } from "@/utils/enum";

export const UNIT_STATUS_TONES: Record<UnitStatus, BadgeTone> = {
  [UnitStatus.Available]: BadgeTone.Good,
  [UnitStatus.Reserved]: BadgeTone.Pending,
  [UnitStatus.Sold]: BadgeTone.Neutral,
  [UnitStatus.Allocated]: BadgeTone.Neutral,
};

// One plot or unit: number, type and size, price, status; the Owner/Admin's
// actions while it is available or reserved.
export default function UnitRow({ unit, locale, canChange, busy, onEdit, onStatus, onRemove }: UnitRowProps) {
  const fromSale = unit.status === UnitStatus.Sold || unit.status === UnitStatus.Allocated;
  const reserved = unit.status === UnitStatus.Reserved;

  return (
    <li className="flex flex-col gap-3 rounded-c16 border border-cd5ddd9 bg-cffffff p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-c16 font-inter-700 wrap-break-word text-c13201b">{unit.label}</p>
          <p className="mt-0.5 text-c14 text-c55625c">
            {UNIT_TYPE_LABELS[unit.type]} · <span className="tabular-nums">{unit.size.value.toLocaleString(locale)}</span> {sizeUnitLabel(unit.size.unit, unit.size.value)}
          </p>
        </div>
        <StatusBadge label={UNIT_STATUS_LABELS[unit.status]} tone={UNIT_STATUS_TONES[unit.status]} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ce7ece9 pt-3">
        <p className="text-c18 font-inter-700 tabular-nums text-c13201b">{formatMoney(unit.priceMinor, unit.currency, locale)}</p>
        {canChange && fromSale && <p className="text-c14 text-c55625c">{unitsContent.fromSale}</p>}
      </div>
      {canChange && !fromSale && (
        <div role="group" aria-label={unitsContent.rowActions(unit.label)} className="grid grid-cols-3 gap-2">
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={onEdit}>
            {unitsContent.edit}
          </Button>
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => onStatus(reserved ? UnitStatus.Available : UnitStatus.Reserved)}>
            {reserved ? unitsContent.release : unitsContent.reserve}
          </Button>
          <Button variant={ButtonVariant.Danger} disabled={busy} onClick={onRemove}>
            {unitsContent.remove}
          </Button>
        </div>
      )}
    </li>
  );
}
