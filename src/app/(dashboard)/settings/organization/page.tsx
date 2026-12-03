import type { Metadata } from "next";
import OrganizationSettings from "@/components/settings/OrganizationSettings";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Company" };

export default function Page() {
  return <OrganizationSettings />;
}
