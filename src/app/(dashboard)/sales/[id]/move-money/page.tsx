import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import MoveMoneyForm from "@/components/sales/MoveMoneyForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Move money between instalments" };

export default function Page() {
  return (
    <OwnerOnly>
      <MoveMoneyForm />
    </OwnerOnly>
  );
}
