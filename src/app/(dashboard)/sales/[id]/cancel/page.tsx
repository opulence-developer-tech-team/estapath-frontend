import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import CancelSaleForm from "@/components/sales/CancelSaleForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Cancel the sale" };

export default function Page() {
  return (
    <OwnerOnly>
      <CancelSaleForm />
    </OwnerOnly>
  );
}
