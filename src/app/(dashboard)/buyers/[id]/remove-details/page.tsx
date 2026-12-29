import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import RemoveDetails from "@/components/removals/RemoveDetails";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Remove personal details" };

export default function Page() {
  return (
    <OwnerOnly>
      <RemoveDetails />
    </OwnerOnly>
  );
}
