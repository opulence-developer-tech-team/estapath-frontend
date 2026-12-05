import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import SaleRefundStep from "@/components/payments/SaleRefundStep";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Refund money from this sale" };

export default function Page() {
  return (
    <OwnerOnly>
      <SaleRefundStep />
    </OwnerOnly>
  );
}
