import Link from "next/link";
import StageBadge from "@/components/buyers/StageBadge";
import { buyerPage } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { BuyerRowProps } from "@/types/buyer";
import { formatInZone, formatPhone } from "@/utils/format";
import { cn } from "@/lib/utils";

// One buyer: a compact row that opens their page. On a phone: name and
// stage, then the next action. From md up the same row lines up as a table.
export default function BuyerRow({ buyer, showAssignee, locale, timezone, now }: BuyerRowProps) {
  const overdue = buyer.nextActionAt !== undefined && new Date(buyer.nextActionAt).getTime() < now;

  return (
    <li>
      <Link
        href={buyerPage(buyer.id)}
        className={cn(
          "flex min-h-16 flex-col gap-1 px-4 py-3 transition-colors hover:bg-cf4f6f5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec",
          "md:grid md:items-center md:gap-4",
          showAssignee ? "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1.4fr)_11rem_minmax(0,1.6fr)]"
        )}
      >
        <span className="flex min-w-0 items-center justify-between gap-3 md:block">
          <span className="min-w-0">
            <span className="block truncate text-c16 font-inter-700 text-c13201b">{buyer.name}</span>
            <span className="block truncate text-c14 tabular-nums text-c55625c">{formatPhone(buyer.phoneE164)}</span>
          </span>
          <span className="shrink-0 md:hidden">
            <StageBadge stage={buyer.stage} />
          </span>
        </span>
        <span className="hidden md:block">
          <StageBadge stage={buyer.stage} />
        </span>
        <span className="min-w-0 text-c14 text-c33413b">
          {buyer.nextAction ? (
            <>
              <span className="block truncate">{buyer.nextAction}</span>
              {buyer.nextActionAt && (
                <span className={cn("block tabular-nums", overdue ? "font-inter-600 text-cb42318" : "text-c55625c")}>
                  {overdue && `${buyersContent.overdue} · `}
                  {formatInZone(buyer.nextActionAt, timezone, locale)}
                </span>
              )}
            </>
          ) : (
            <span className="text-c55625c">{buyersContent.noNextAction}</span>
          )}
        </span>
        {showAssignee && (
          <span className="truncate text-c14 text-c55625c">{buyer.assignedUser ? buyer.assignedUser.name : buyersContent.unassigned}</span>
        )}
      </Link>
    </li>
  );
}
