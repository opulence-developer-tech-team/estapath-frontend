import type { Metadata } from "next";
import EstatePlansTab from "@/components/estates/EstatePlansTab";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Payment plans" };

export default function Page() {
  return <EstatePlansTab />;
}
