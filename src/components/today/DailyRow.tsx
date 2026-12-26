"use client";

import Icon from "@/components/shared/Icon";
import StatusBadge from "@/components/shared/StatusBadge";
import OpenRow from "@/components/today/OpenRow";
import { useHydrated } from "@/hooks/useHydrated";
import { rowButtonId } from "@/constants/today";
import { todayContent } from "@/resources/today";
import { DailyRowProps } from "@/types/today";
import { formatDateInZone, timeInZone } from "@/utils/format";
import { BadgeTone, DailyReason, IconName } from "@/utils/enum";
import { cn } from "@/lib/utils";

// One buyer on the list: who, and why in one line (written by the API).
// Tapping it opens it in its place.
export default function DailyRow({ row, locale, now, open, onToggle, team, ahead, onCleared, onRefresh, onAsk }: DailyRowProps) {
  const hydrated = useHydrated();
  // A new buyer's line already says "No rep yet".
  const noRep = row.noRep && row.reason !== DailyReason.NewBuyer;
  const buttonId = rowButtonId(row.buyer.id);
  return (
    <li className={cn("scroll-mt-20", open && "bg-cffffff")}>
      <button
        type="button"
        id={buttonId}
        aria-expanded={open}
        disabled={!hydrated}
        onClick={onToggle}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-c16 font-inter-600 break-words text-c0f172a">{row.buyer.name}</span>
          <span className="text-c14 break-words text-c334155">{row.line}</span>
          {row.note && <span className="text-c14 break-words text-c5b6b80">{row.note}</span>}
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
        </span>
        <Icon name={IconName.ArrowRight} className={cn("size-5 shrink-0 text-c5b6b80 transition-transform", open && "rotate-90")} />
      </button>
      {open && <OpenRow row={row} team={team} ahead={ahead} onCleared={onCleared} onRefresh={onRefresh} onAsk={onAsk} />}
    </li>
  );
}
