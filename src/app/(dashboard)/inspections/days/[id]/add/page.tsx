import type { Metadata } from "next";
import AddBuyers from "@/components/groupDays/AddBuyers";
import { groupDaysContent } from "@/resources/groupDays";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: groupDaysContent.addTitle };

export default function Page() {
  return <AddBuyers />;
}
