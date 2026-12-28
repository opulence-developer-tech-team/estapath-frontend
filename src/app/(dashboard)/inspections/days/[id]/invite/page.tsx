import type { Metadata } from "next";
import InviteBuyers from "@/components/groupDays/InviteBuyers";
import { groupDaysContent } from "@/resources/groupDays";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: groupDaysContent.invite };

export default function Page() {
  return <InviteBuyers />;
}
