import Link from "@/components/shared/PageLink";
import StageBadge from "@/components/buyers/StageBadge";
import Icon from "@/components/shared/Icon";
import { BUYER_ROW_COLUMNS, buyerPage } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { chatCardContent } from "@/resources/chatImportsCard";
import { BuyerRowProps } from "@/types/buyer";
import { isOverdueFollowUp } from "@/utils/followUp";
import { formatInZone } from "@/utils/format";
import PhoneText from "@/components/shared/PhoneText";
import { cn } from "@/lib/utils";
import { IconName } from "@/utils/enum";

// One buyer: a compact row that opens their page. On a phone: name and
// stage, then the next action. From md up the same row lines up as a table.
export default function BuyerRow({ buyer, showAssignee, locale, timezone, now }: BuyerRowProps) {
  const overdue = isOverdueFollowUp(buyer.nextActionAt, timezone, now);

  return (
    <li>
      <Link
        href={buyerPage(buyer.id)}
        className={cn(
          "flex min-h-16 flex-col gap-1 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec",
          "md:grid md:items-center md:gap-4",
          showAssignee ? BUYER_ROW_COLUMNS.withAssignee : BUYER_ROW_COLUMNS.withoutAssignee
        )}
      >
        <span className="flex min-w-0 items-center justify-between gap-3 md:block">
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate text-c16 font-inter-700 text-c0f172a">{buyer.name}</span>
              {/* 5d (correction 2.3): asked not to be contacted. */}
              {buyer.optedOut && <span className="shrink-0 rounded-full border border-cf3d58a bg-cfff6df px-2 text-c12 font-inter-600 text-c7a4a04">{chatCardContent.doNotContact}</span>}
            </span>
            <span className="block truncate text-c14 tabular-nums text-c5b6b80"><PhoneText e164={buyer.phoneE164} /></span>
          </span>
          <span className="shrink-0 md:hidden">
            <StageBadge stage={buyer.stage} />
          </span>
        </span>
        <span className="hidden md:block">
          <StageBadge stage={buyer.stage} />
        </span>
        <span className="min-w-0 text-c14 text-c334155">
          {buyer.nextAction ? (
            <>
              <span className="block truncate">{buyer.nextAction}</span>
              {buyer.nextActionAt && (
                <span className={cn("flex items-center gap-1 tabular-nums", overdue ? "font-inter-600 text-cbe123c" : "text-c5b6b80")}>
                  {overdue && <Icon name={IconName.Alert} className="size-3.5" />}
                  {overdue && `${buyersContent.overdue} · `}
                  {formatInZone(buyer.nextActionAt, timezone, locale)}
                </span>
              )}
            </>
          ) : (
            <span className="text-c5b6b80">{buyersContent.noNextAction}</span>
          )}
        </span>
        {showAssignee && (
          <span className="truncate text-c14 text-c5b6b80">{buyer.assignedUser ? buyer.assignedUser.name : buyersContent.unassigned}</span>
        )}
      </Link>
    </li>
  );
}
