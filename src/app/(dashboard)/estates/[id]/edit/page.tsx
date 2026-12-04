import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import EstateEdit from "@/components/estates/EstateEdit";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Edit estate" };

export default function Page() {
  return (
    <OwnerOnly>
      <EstateEdit />
    </OwnerOnly>
  );
}
