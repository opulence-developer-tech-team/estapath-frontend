import type { Metadata } from "next";
import OrganizationsPanel from "@/components/platform/OrganizationsPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Organisations" };

export default function Page() {
  return <OrganizationsPanel />;
}
