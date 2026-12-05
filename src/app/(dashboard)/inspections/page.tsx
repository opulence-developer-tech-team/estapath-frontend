import type { Metadata } from "next";
import InspectionsPanel from "@/components/inspections/InspectionsPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Inspections" };

export default function Page() {
  return <InspectionsPanel />;
}
