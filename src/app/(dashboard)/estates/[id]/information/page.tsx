import type { Metadata } from "next";
import EstateInfoTab from "@/components/estates/EstateInfoTab";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Property information" };

export default function Page() {
  return <EstateInfoTab />;
}
