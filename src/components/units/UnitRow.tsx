import Button from "@/components/shared/Button";
import StatusBadge from "@/components/shared/StatusBadge";
import { sizeUnitLabel, UNIT_STATUS_LABELS, UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { UnitRowProps } from "@/types/unit";
import { houseSummary } from "@/utils/house";
import { formatMoney } from "@/utils/money";
import { cn } from "@/lib/utils";
import { BadgeTone, ButtonVariant, UnitStatus } from "@/utils/enum";

export const UNIT_STATUS_TONES: Record<UnitStatus, BadgeTone> = {
  [UnitStatus.Available]: BadgeTone.Good,
  [UnitStatus.Reserved]: BadgeTone.Pending,
  [UnitStatus.Sold]: BadgeTone.Neutral,
  [UnitStatus.Allocated]: BadgeTone.Neutral,
};

// The desktop table's columns; UnitsPanel's heading row uses the same. The
// actions column is there only for people who can change units.
export const unitColumns = (withActions: boolean) =>
  cn(
    "grid items-center gap-4",
    withActions ? "grid-cols-[minmax(3.5rem,1fr)_minmax(max-content,1.2fr)_minmax(max-content,1fr)_7.5rem_16rem]" : "grid-cols-[minmax(3.5rem,1fr)_minmax(max-content,1.2fr)_minmax(max-content,1fr)_7.5rem]"
  );

// One plot or unit (P2-FIX). Below 1280 px: a compact row (number, type and
// size, price, status) that opens its actions when tapped, so hundreds of
// plots stay easy to scroll. From 1280 px: a table line with the actions
// always shown.
export default function UnitRow({ unit, locale, canChange, busy, isDesktop, open, onToggle, onEdit, onStatus, onRemove }: UnitRowProps) {
  const fromSale = unit.status === UnitStatus.Sold || unit.status === UnitStatus.Allocated;
  const reserved = unit.status === UnitStatus.Reserved;
  const actionsId = `unit-actions-${unit.id}`;
  const showActions = canChange && open;

  const label = <span className="block truncate text-c16 font-inter-700 text-c0f172a">{unit.label}</span>;
  const house = houseSummary(unit.house, locale);
  const typeAndSize = (
    <span className="block truncate text-c14 text-c5b6b80">
      {UNIT_TYPE_LABELS[unit.type]} · <span className="tabular-nums">{unit.size.value.toLocaleString(locale)}</span> {sizeUnitLabel(unit.size.unit, unit.size.value)}
    </span>
  );
  const houseLine = (className?: string) => house && <span className={cn("block text-c14 text-c5b6b80 wrap-break-word", className)}>{house}</span>;
  const details = (
    <>
      {typeAndSize}
      {houseLine()}
    </>
  );
  const price = <span className="block text-c16 font-inter-700 tabular-nums whitespace-nowrap text-c0f172a">{formatMoney(unit.priceMinor, unit.currency, locale)}</span>;
  const badge = <StatusBadge label={UNIT_STATUS_LABELS[unit.status]} tone={UNIT_STATUS_TONES[unit.status]} />;

  const actions = fromSale ? (
    <p id={actionsId} className="text-c14 text-c5b6b80">
      {unitsContent.fromSale}
    </p>
  ) : (
    <div id={actionsId} role="group" aria-label={unitsContent.rowActions(unit.label)} className="grid grid-cols-3 gap-2">
      <Button variant={ButtonVariant.Secondary} className="h-11 px-2 text-c14" disabled={busy} onClick={onEdit}>
        {unitsContent.edit}
      </Button>
      <Button
        variant={ButtonVariant.Secondary}
        className="h-11 px-2 text-c14"
        disabled={busy}
        onClick={() => onStatus(reserved ? UnitStatus.Available : UnitStatus.Reserved)}
      >
        {reserved ? unitsContent.release : unitsContent.reserve}
      </Button>
      <Button variant={ButtonVariant.Danger} className="h-11 px-2 text-c14" disabled={busy} onClick={onRemove}>
        {unitsContent.remove}
      </Button>
    </div>
  );

  // A house's details ("4 bed · 5 bath · …") take a second line under the
  // size, price and status columns. Their unwrapped width set the columns'
  // minimum and pushed the row's actions out of the table (5b design shots,
  // 13 December); contain:inline-size gives them no width of their own, so
  // they wrap within the columns the other rows share.
  if (isDesktop) {
    return (
      <li className={cn(unitColumns(canChange), "gap-y-1 px-4 py-3")}>
        <span className="min-w-0">{label}</span>
        <span className="min-w-0">{typeAndSize}</span>
        <span className="text-right">{price}</span>
        <span>{badge}</span>
        {canChange && <span>{actions}</span>}
        {houseLine("col-start-2 col-end-5 min-w-0 [contain:inline-size]")}
      </li>
    );
  }

  const summary = (
    <>
      <span className="min-w-0 flex-1">
        {label}
        {details}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        {price}
        {badge}
      </span>
    </>
  );

  return (
    <li className={cn(open && "bg-cf8fafc")}>
      {canChange ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={actionsId}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec"
        >
          {summary}
        </button>
      ) : (
        <div className="flex min-h-16 items-center gap-3 px-4 py-3">{summary}</div>
      )}
      {showActions && <div className="px-4 pb-4">{actions}</div>}
    </li>
  );
}
