import type { Metadata } from "next";
import EstatesPanel from "@/components/estates/EstatesPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Estates" };

export default function Page() {
  return <EstatesPanel />;
}
