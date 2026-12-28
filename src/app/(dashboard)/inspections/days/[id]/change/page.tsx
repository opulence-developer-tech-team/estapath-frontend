import type { Metadata } from "next";
import ChangeGroupDay from "@/components/groupDays/ChangeGroupDay";
import { groupDaysContent } from "@/resources/groupDays";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: groupDaysContent.changeTitle };

export default function Page() {
  return <ChangeGroupDay />;
}
