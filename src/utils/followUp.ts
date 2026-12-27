import { todayContent, WHEN_LABELS } from "@/resources/today";
import { FollowUpDay } from "@/types/today";
import { addDaysToDate, dateInZone, formatShortDay, todayInZone } from "@/utils/format";
import { FollowUpWhen } from "@/utils/enum";

const DAYS: Partial<Record<FollowUpWhen, number>> = { [FollowUpWhen.Tomorrow]: 1, [FollowUpWhen.InThreeDays]: 3 };

/** "Tomorrow, Tue 29 Dec"; only the day when a Sunday moved it to Monday. */
export const suggestedDay = ({ when, date }: FollowUpDay, today: string, locale?: string) => {
  const days = DAYS[when];
  const day = formatShortDay(date, locale);
  return days !== undefined && addDaysToDate(today, days) !== date ? day : todayContent.dayOf(WHEN_LABELS[when], day);
};

/**
 * Overdue, as the backend counts it (src/buyer/followUp.ts there): its day,
 * in the organisation's time zone, is before today. One due at 9 this
 * morning is still due today at 11.
 */
export const isOverdueFollowUp = (nextActionAt: string | undefined, timeZone = "UTC", now: number) =>
  nextActionAt !== undefined && dateInZone(nextActionAt, timeZone) < todayInZone(timeZone, new Date(now));
