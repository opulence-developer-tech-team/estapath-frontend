import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import RemovedBuyers from "@/components/removals/RemovedBuyers";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Removed buyers" };

export default function Page() {
  return (
    <OwnerOnly>
      <RemovedBuyers />
    </OwnerOnly>
  );
}
