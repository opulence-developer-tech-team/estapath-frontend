import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import OrganizationActivity from "@/components/activity/OrganizationActivity";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Activity log" };

export default function Page() {
  return (
    <OwnerOnly>
      <OrganizationActivity />
    </OwnerOnly>
  );
}
