import type { Metadata } from "next";
import SaleDetail from "@/components/sales/SaleDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Sale" };

export default function Page() {
  return <SaleDetail />;
}
