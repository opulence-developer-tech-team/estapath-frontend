import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import EstateForm from "@/components/estates/EstateForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Add an estate" };

export default function Page() {
  return (
    <OwnerOnly>
      <EstateForm />
    </OwnerOnly>
  );
}
