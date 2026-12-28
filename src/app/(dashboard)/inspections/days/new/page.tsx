import type { Metadata } from "next";
import NewGroupDay from "@/components/groupDays/NewGroupDay";
import { groupDaysContent } from "@/resources/groupDays";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: groupDaysContent.newTitle };

export default function Page() {
  return <NewGroupDay />;
}
