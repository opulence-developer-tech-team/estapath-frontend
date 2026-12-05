import type { Metadata } from "next";
import BuyerForm from "@/components/buyers/BuyerForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Add a buyer" };

export default function Page() {
  return <BuyerForm />;
}
