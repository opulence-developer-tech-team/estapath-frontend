import type { Metadata } from "next";
import EstatePageTab from "@/components/estates/EstatePageTab";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Estate page" };

export default function Page() {
  return <EstatePageTab />;
}
