import { openedLater } from "@/components/shared/openedLater";

// Booking or changing an inspection, opened from a buyer (17 §C3).
export default openedLater(() => import("@/components/inspections/InspectionForm"));
