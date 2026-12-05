import type { Metadata } from "next";
import { Suspense } from "react";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import RefundForm from "@/components/payments/RefundForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Refund money" };

// It reads the address (useSearchParams), so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <OwnerOnly>
        <RefundForm />
      </OwnerOnly>
    </Suspense>
  );
}
