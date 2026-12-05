import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import ReverseForm from "@/components/payments/ReverseForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Reverse the payment" };

export default function Page() {
  return (
    <OwnerOnly>
      <ReverseForm />
    </OwnerOnly>
  );
}
