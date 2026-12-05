import type { Metadata } from "next";
import { Suspense } from "react";

import RecordPaymentForm from "@/components/payments/RecordPaymentForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Record a payment" };

// It reads the address (useSearchParams), so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <RecordPaymentForm />
    </Suspense>
  );
}
