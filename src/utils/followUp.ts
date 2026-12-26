import { todayContent, WHEN_LABELS } from "@/resources/today";
import { FollowUpDay } from "@/types/today";
import { addDaysToDate, formatShortDay } from "@/utils/format";
import { FollowUpWhen } from "@/utils/enum";

const DAYS: Partial<Record<FollowUpWhen, number>> = { [FollowUpWhen.Tomorrow]: 1, [FollowUpWhen.InThreeDays]: 3 };

/** "Tomorrow, Tue 29 Dec"; only the day when a Sunday moved it to Monday. */
export const suggestedDay = ({ when, date }: FollowUpDay, today: string, locale?: string) => {
  const days = DAYS[when];
  const day = formatShortDay(date, locale);
  return days !== undefined && addDaysToDate(today, days) !== date ? day : todayContent.dayOf(WHEN_LABELS[when], day);
};
