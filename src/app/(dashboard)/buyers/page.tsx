import type { Metadata } from "next";
import { Suspense } from "react";
import BuyersFromQuery from "@/components/buyers/BuyersFromQuery";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Buyers" };

// The list reads its first filters from the address, so it renders inside Suspense.
export default function Page() {
  return (
    <Suspense fallback={null}>
      <BuyersFromQuery />
    </Suspense>
  );
}
