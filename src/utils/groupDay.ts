import { DAY_STATUS, groupDaysContent } from "@/resources/groupDays";
import { GroupDay } from "@/types/groupDay";
import { BadgeTone } from "@/utils/enum";
import { dateInZone, todayInZone } from "@/utils/format";
import { InspectionDayStatus } from "@/utils/paperEnum";

// A group day's badge. The service calls a day "still to close" from its
// start; on the day itself that isn't late yet, so it says "Today".
export const dayState = (day: Pick<GroupDay, "startsAt" | "timezone" | "status" | "stillToClose">, at: Date = new Date()) => {
  if (day.status === InspectionDayStatus.Open && dateInZone(day.startsAt, day.timezone) === todayInZone(day.timezone, at)) {
    return { label: groupDaysContent.today, tone: BadgeTone.Pending, isOverdue: false };
  }
  return { ...(day.stillToClose ? { label: groupDaysContent.stillToClose, tone: BadgeTone.Overdue } : DAY_STATUS[day.status]), isOverdue: day.stillToClose };
};
