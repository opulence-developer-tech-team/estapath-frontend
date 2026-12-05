import type { Metadata } from "next";
import BuyerEdit from "@/components/buyers/BuyerEdit";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Edit buyer" };

export default function Page() {
  return <BuyerEdit />;
}
