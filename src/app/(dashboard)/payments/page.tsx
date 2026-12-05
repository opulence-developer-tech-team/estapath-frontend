import type { Metadata } from "next";
import { Suspense } from "react";

import PaymentsHome from "@/components/payments/PaymentsHome";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Payments" };

// It reads the address (useSearchParams), so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <PaymentsHome />
    </Suspense>
  );
}
