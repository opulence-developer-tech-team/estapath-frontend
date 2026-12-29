import Link from "@/components/shared/PageLink";
import StatusBadge from "@/components/shared/StatusBadge";
import { salePage } from "@/constants/sale";
import { collectionsContent } from "@/resources/collections";
import { OverdueSaleRowProps } from "@/types/collections";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { BadgeTone } from "@/utils/enum";

// One overdue sale: who, which unit, how much, how long, and the rep. Opens the sale.
export default function OverdueSaleRow({ item, currency, locale, showRep }: OverdueSaleRowProps) {
  return (
    <li>
      <Link
        href={salePage(item.saleId)}
        className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      >
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-c16 font-inter-600 text-c0f172a">{item.buyer.name}</span>
          <span className="truncate text-c14 text-c334155">{collectionsContent.unitLine(item.unit.label, item.estate.name)}</span>
          <span className="truncate text-c14 text-c5b6b80">
            {collectionsContent.since(formatCalendarDate(item.overdueSince, locale))} · {collectionsContent.instalments(item.overdueCount)}
            {showRep && <> · {item.rep ? collectionsContent.rep(item.rep.name) : collectionsContent.noRep}</>}
          </span>
          {item.pendingMinor > 0 && <span className="text-c14 text-c334155">{collectionsContent.waiting(formatMoney(item.pendingMinor, currency, locale))}</span>}
        </span>
        <span className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
          <span className="text-c18 font-inter-700 tabular-nums text-cbe123c">{formatMoney(item.overdueMinor, currency, locale)}</span>
          <StatusBadge label={collectionsContent.daysOverdue(item.daysOverdue)} tone={BadgeTone.Overdue} />
        </span>
      </Link>
    </li>
  );
}
