import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import SupportAccessSettings from "@/components/settings/SupportAccessSettings";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Support access" };

export default function Page() {
  return (
    <OwnerOnly>
      <SupportAccessSettings />
    </OwnerOnly>
  );
}
