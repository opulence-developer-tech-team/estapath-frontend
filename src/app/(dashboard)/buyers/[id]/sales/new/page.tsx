import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import SaleForm from "@/components/sales/SaleForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Record a sale" };

export default function Page() {
  return (
    <OwnerOnly>
      <SaleForm />
    </OwnerOnly>
  );
}
