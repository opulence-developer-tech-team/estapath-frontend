import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { placeholders } from "@/resources/placeholders";
import { manyUnitsContent, PASTED_PROBLEMS } from "@/resources/manyUnits";
import { sizeUnitLabel, UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { PastedPlotsFieldsProps } from "@/types/unit";
import { cn } from "@/lib/utils";
import { UnitType } from "@/utils/enum";
import { formatMoney } from "@/utils/money";
import { readPastedPlots } from "@/utils/plotNumbers";

const TYPES = Object.values(UnitType).map((type) => ({ value: type, label: UNIT_TYPE_LABELS[type] }));

// Rows copied from Excel (doc 19 §A4): every one is shown as it was read,
// and one that can't be read says why. Those come first.
export default function PastedPlotsFields({ market, value, onChange }: PastedPlotsFieldsProps) {
  const rows = readPastedPlots(value.pasted, market.currency);
  const bad = rows.filter((row) => row.problem);
  const good = rows.filter((row) => !row.problem);

  return (
    <>
      <TextArea
        label={manyUnitsContent.paste}
        hint={manyUnitsContent.pasteHint}
        placeholder={placeholders.pastedPlots}
        rows={5}
        autoComplete="off"
        spellCheck={false}
        value={value.pasted}
        onChange={(event) => onChange({ ...value, pasted: event.target.value })}
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Select label={unitsContent.type} value={value.pastedType} onChange={(event) => onChange({ ...value, pastedType: event.target.value as UnitType })} options={TYPES} />
        <Select label={unitsContent.sizeUnit} value={value.pastedSizeUnit} onChange={(event) => onChange({ ...value, pastedSizeUnit: event.target.value })} options={market.sizeUnits.map((code) => ({ value: code, label: sizeUnitLabel(code) }))} />
      </div>
      {rows.length > 0 && (
        <div className="flex flex-col gap-3">
          <p role="status" className={cn("rounded-c12 px-4 py-3 text-c14 font-inter-600 text-c0f172a", bad.length ? "bg-cfff6df" : "bg-ce6f0ec")}>
            {manyUnitsContent.pasteReady(good.length, value.pastedType)} {bad.length > 0 && manyUnitsContent.pasteBad(bad.length)}
          </p>
          <div role="region" aria-label={manyUnitsContent.pastedRows} tabIndex={0} className="max-h-80 overflow-y-auto rounded-c12 border border-ce2e8f0">
            <ul className="divide-y divide-cf1f5f9">
              {[...bad, ...good].map((row) => (
                <li key={row.line} className="flex items-baseline justify-between gap-3 px-4 py-2.5 text-c14">
                  {row.problem ? (
                    <>
                      <span className="min-w-0 truncate text-c334155">{row.text}</span>
                      <span className="shrink-0 text-right text-cb42318">
                        {manyUnitsContent.line(row.line)}: {PASTED_PROBLEMS[row.problem]}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 wrap-break-word font-inter-600 text-c0f172a">{row.label}</span>
                      <span className="shrink-0 text-right tabular-nums text-c334155">
                        {row.sizeValue!.toLocaleString(market.locale)} {sizeUnitLabel(value.pastedSizeUnit, row.sizeValue!)} · {formatMoney(row.priceMinor!, market.currency, market.locale)}
                      </span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
