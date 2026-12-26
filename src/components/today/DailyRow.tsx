import Link from "next/link";
import StatusBadge from "@/components/shared/StatusBadge";
import { buyerPage } from "@/constants/buyer";
import { todayContent } from "@/resources/today";
import { DailyRowProps } from "@/types/today";
import { formatDateInZone, timeInZone } from "@/utils/format";
import { BadgeTone, DailyReason } from "@/utils/enum";

// One buyer on the list: who, and why in one line (written by the API).
export default function DailyRow({ row, locale, now }: DailyRowProps) {
  // A new buyer's line already says "No rep yet".
  const noRep = row.noRep && row.reason !== DailyReason.NewBuyer;
  return (
    <li>
      <Link
        href={buyerPage(row.buyer.id)}
        className="flex min-h-16 flex-col justify-center gap-1 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec"
      >
        <span className="text-c16 font-inter-600 break-words text-c0f172a">{row.buyer.name}</span>
        <span className="text-c14 break-words text-c334155">{row.line}</span>
        {row.note && <span className="text-c14 text-c5b6b80">{row.note}</span>}
        {row.timezone && now > 0 && <span className="text-c14 text-c5b6b80">{todayContent.theirTime(timeInZone(new Date(now), row.timezone))}</span>}
        {row.movedTimes && <span className="text-c14 text-c5b6b80">{todayContent.moved(row.movedTimes)}</span>}
        {(row.optedOut || noRep || row.labels.length > 0) && (
          <span className="mt-1 flex flex-wrap gap-2">
            {row.optedOut && <StatusBadge label={todayContent.optedOut(row.optedOut.at && formatDateInZone(row.optedOut.at, undefined, locale))} tone={BadgeTone.Rejected} />}
            {noRep && <StatusBadge label={todayContent.noRep} tone={BadgeTone.Pending} />}
            {row.labels.map((label) => (
              <StatusBadge key={label.reason} label={label.text} tone={BadgeTone.Neutral} />
            ))}
          </span>
        )}
      </Link>
    </li>
  );
}
