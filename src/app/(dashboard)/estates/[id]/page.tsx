import type { Metadata } from "next";
import EstateDetail from "@/components/estates/EstateDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Estate" };

export default function Page() {
  return <EstateDetail />;
}
