import type { Metadata } from "next";
import SupportGrantsPanel from "@/components/platform/SupportGrantsPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Support access" };

export default function Page() {
  return <SupportGrantsPanel />;
}
