import { openedLater } from "@/components/shared/openedLater";

// "How did it go?", opened from a buyer, Today and a group day: those pages
// stay as light as they were (17 §C3).
export default openedLater(() => import("@/components/inspections/OutcomeForm"));
