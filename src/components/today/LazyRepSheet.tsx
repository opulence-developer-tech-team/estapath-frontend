import { openedLater } from "@/components/shared/openedLater";

// The Owner gives a buyer to someone: its scripts come when it is opened, so
// Today stays as light as it was (17 §C3).
export default openedLater(() => import("@/components/today/RepSheet"));
