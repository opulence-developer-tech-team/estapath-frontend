import { DateOrder } from "@/utils/enum";

export const DATE_ORDER_LABELS: Record<DateOrder, string> = {
  [DateOrder.DayFirst]: "Day first (05/07/2026 is 5 July)",
  [DateOrder.MonthFirst]: "Month first (05/07/2026 is 7 May)",
};
