import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import OrganizationSettings from "@/components/settings/OrganizationSettings";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Company" };

export default function Page() {
  return (
    <OwnerOnly>
      <OrganizationSettings />
    </OwnerOnly>
  );
}
