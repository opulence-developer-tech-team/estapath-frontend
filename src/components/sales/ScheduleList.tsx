import { InstalmentStateBadge } from "@/components/sales/SaleStatusBadge";
import { salesContent } from "@/resources/sales";
import { salesCardContent } from "@/resources/salesCard";
import { SaleInstalment } from "@/types/sale";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { InstalmentState } from "@/utils/enum";

// The schedule: one compact row per instalment with its state (an icon and
// a word), what is due, and what is paid or still owed.
export default function ScheduleList({ instalments, currency, locale }: { instalments: SaleInstalment[]; currency: string; locale: string }) {
  const money = (minor: number) => formatMoney(minor, currency, locale);
  return (
    <ol aria-label={salesContent.scheduleTitle} className="flex flex-col divide-y divide-ce2e8f0">
      {instalments.map((row) => (
        <li key={row.id} className="flex items-start justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <p className="text-c14 font-inter-600 text-c0f172a">{row.isDeposit ? salesCardContent.deposit : salesCardContent.instalment(row.sequence)}</p>
            <p className="text-c12 tabular-nums text-c5b6b80">{salesContent.dueOn(formatCalendarDate(row.dueDate, locale))}</p>
            {row.state !== InstalmentState.Paid && row.paidMinor > 0 && (
              <p className="text-c12 tabular-nums text-c334155">{salesContent.paidOf(money(row.paidMinor), money(row.amountDueMinor))}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="text-c14 font-inter-600 tabular-nums text-c0f172a">{money(row.state === InstalmentState.Paid ? row.amountDueMinor : row.owedMinor)}</span>
            <InstalmentStateBadge state={row.state} />
          </div>
        </li>
      ))}
    </ol>
  );
}
