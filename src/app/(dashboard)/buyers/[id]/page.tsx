import type { Metadata } from "next";
import BuyerDetail from "@/components/buyers/BuyerDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Buyer" };

export default function Page() {
  return <BuyerDetail />;
}
