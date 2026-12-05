import { SchedulePreviewProps } from "@/types/sale";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";

// A schedule before it is saved: one compact row per line, the total last.
export default function SchedulePreview({ lines, currency, locale, totalLabel }: SchedulePreviewProps) {
  const total = lines.reduce((sum, line) => sum + line.amountMinor, 0);
  return (
    <ol className="flex flex-col divide-y divide-ce2e8f0 rounded-c12 border border-ce2e8f0 bg-cffffff">
      {lines.map((line) => (
        <li key={line.key} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
          <div className="min-w-0">
            <p className="text-c14 font-inter-600 text-c0f172a">{line.label}</p>
            <p className="text-c12 tabular-nums text-c5b6b80">
              {formatCalendarDate(line.dueDate, locale)}
              {line.note && ` · ${line.note}`}
            </p>
          </div>
          <span className="shrink-0 text-c14 font-inter-600 tabular-nums text-c0f172a">{formatMoney(line.amountMinor, currency, locale)}</span>
        </li>
      ))}
      <li className="flex items-baseline justify-between gap-3 bg-cf8fafc px-4 py-2.5">
        <span className="text-c14 font-inter-700 text-c0f172a">{totalLabel}</span>
        <span className="text-c14 font-inter-700 tabular-nums text-c0f172a">{formatMoney(total, currency, locale)}</span>
      </li>
    </ol>
  );
}
