import type { Metadata } from "next";
import PaymentDetail from "@/components/payments/PaymentDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Payment" };

export default function Page() {
  return <PaymentDetail />;
}
