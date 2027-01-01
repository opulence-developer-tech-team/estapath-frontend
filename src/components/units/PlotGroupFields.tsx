import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { placeholders } from "@/resources/placeholders";
import { manyUnitsContent, plotNumberProblem } from "@/resources/manyUnits";
import { sizeUnitLabel, UNIT_TYPE_LABELS, unitsContent } from "@/resources/units";
import { PlotGroupFieldsProps } from "@/types/unit";
import { cn } from "@/lib/utils";
import { UnitType } from "@/utils/enum";
import { readPositive } from "@/utils/manyUnits";
import { formatMoney, toMinorUnits } from "@/utils/money";
import { readPlotNumbers } from "@/utils/plotNumbers";

const TYPES = Object.values(UnitType).map((type) => ({ value: type, label: UNIT_TYPE_LABELS[type] }));
const LINK = "inline-flex min-h-12 items-center text-left text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4";

// Plots that go in together (doc 19 §A4). Under the fields the screen says
// what it understood, before anything is saved.
export default function PlotGroupFields({ index, only, market, value, onChange, onRemove }: PlotGroupFieldsProps) {
  const set = (change: Partial<typeof value>) => onChange({ ...value, ...change });
  const read = readPlotNumbers(value.numbers, value.ones);
  const size = readPositive(value.size);
  const priceMinor = toMinorUnits(value.price, market.currency);
  const rest = [
    ...(size ? [`${size.toLocaleString(market.locale)} ${sizeUnitLabel(value.sizeUnit, size)}`] : []),
    ...(priceMinor ? [manyUnitsContent.each(formatMoney(priceMinor, market.currency, market.locale))] : []),
  ];

  return (
    <fieldset className={cn("flex min-w-0 flex-col gap-5", !only && "rounded-c12 border border-ce2e8f0 p-4")}>
      <legend className={cn(only ? "sr-only" : "px-1 text-c14 font-inter-600 text-c0f172a")}>{manyUnitsContent.group(index)}</legend>
      <Input
        label={manyUnitsContent.numbers}
        placeholder={placeholders.plotNumbers}
        hint={manyUnitsContent.numbersHint}
        value={value.numbers}
        onChange={(event) => set({ numbers: event.target.value, ones: value.ones.filter((one) => event.target.value.includes(one)) })}
        autoComplete="off"
        autoCapitalize="characters"
        required
      />
      <div className="grid grid-cols-2 gap-3 sm:gap-5">
        <Input label={unitsContent.size} placeholder={placeholders.size} inputMode="decimal" autoComplete="off" value={value.size} onChange={(event) => set({ size: event.target.value })} required />
        <Select label={unitsContent.sizeUnit} value={value.sizeUnit} onChange={(event) => set({ sizeUnit: event.target.value })} options={market.sizeUnits.map((code) => ({ value: code, label: sizeUnitLabel(code) }))} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Select label={unitsContent.type} value={value.type} onChange={(event) => set({ type: event.target.value as UnitType })} options={TYPES} />
        <Input label={unitsContent.price(market.currency)} placeholder={placeholders.price} inputMode="decimal" autoComplete="off" className="tabular-nums" value={value.price} onChange={(event) => set({ price: event.target.value })} required />
      </div>
      <div role="status" className="empty:hidden">
        {(read.labels.length > 0 || read.problem) && (
          <div className={cn("rounded-c12 px-4 py-3 text-c14", read.problem ? "bg-cfff6df text-c0f172a" : "bg-ce6f0ec text-c0f172a")}>
            <p className="font-inter-600 wrap-break-word">{read.problem ? plotNumberProblem(read.problem.kind, read.problem.text, read.problem.count) : manyUnitsContent.understood(read.labels.length, value.type, read.parts, rest)}</p>
            {read.doubts.map((doubt) => (
              <div key={doubt.text} className="mt-1">
                {(doubt.asOne || doubt.count > 0) && <p>{doubt.asOne ? manyUnitsContent.readAsOne(doubt.text) : manyUnitsContent.readAsMany(doubt)}</p>}
                <button type="button" className={LINK} onClick={() => set({ ones: doubt.asOne ? value.ones.filter((one) => one !== doubt.text) : [...value.ones, doubt.text] })}>
                  {doubt.asOne ? (doubt.count > 0 ? manyUnitsContent.sayMany(doubt) : manyUnitsContent.undoOne) : manyUnitsContent.sayOne(doubt.text)}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {!only && (
        <button type="button" onClick={onRemove} className={cn(LINK, "self-start")}>
          {manyUnitsContent.removeGroup}
        </button>
      )}
    </fieldset>
  );
}
