import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import ImportDetail from "@/components/imports/ImportDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Import" };

export default function Page() {
  return (
    <OwnerOnly>
      <ImportDetail />
    </OwnerOnly>
  );
}
