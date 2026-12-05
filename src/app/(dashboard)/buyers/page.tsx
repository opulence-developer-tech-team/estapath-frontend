import type { Metadata } from "next";
import BuyersPanel from "@/components/buyers/BuyersPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Buyers" };

export default function Page() {
  return <BuyersPanel />;
}
