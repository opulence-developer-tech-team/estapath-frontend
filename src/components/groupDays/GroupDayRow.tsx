"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import StatusBadge from "@/components/shared/StatusBadge";
import { groupDayPage } from "@/constants/groupDay";
import { DAY_STATUS, groupDaysContent } from "@/resources/groupDays";
import { RootState } from "@/store/redux";
import { GroupDayRowProps } from "@/types/groupDay";
import { BadgeTone } from "@/utils/enum";
import { InspectionDayStatus } from "@/utils/paperEnum";
import { formatInZone } from "@/utils/format";

// One group day in a list: when, where, how full, and its state.
export default function GroupDayRow({ day }: GroupDayRowProps) {
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const { label, tone } = day.stillToClose ? { label: groupDaysContent.stillToClose, tone: BadgeTone.Overdue } : DAY_STATUS[day.status];
  return (
    <li>
      <Link
        href={groupDayPage(day.id)}
        className="flex min-h-16 flex-col gap-1 px-4 py-3 transition-colors hover:bg-cf8fafc focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ce6f0ec"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0 text-c16 font-inter-700 wrap-break-word text-c0f172a">{day.estate.name}</span>
          <span className="shrink-0">
            <StatusBadge label={label} tone={tone} />
          </span>
        </span>
        <span className="text-c14 tabular-nums text-c334155">
          {formatInZone(day.startsAt, day.timezone, locale)} · {groupDaysContent.seats(day.seatsTaken, day.seats)}
        </span>
        {day.changedAt && <span className="text-c14 font-inter-600 text-c7a4a04">{day.status === InspectionDayStatus.Cancelled ? groupDaysContent.cancelledSince : groupDaysContent.changedSince}</span>}
      </Link>
    </li>
  );
}
