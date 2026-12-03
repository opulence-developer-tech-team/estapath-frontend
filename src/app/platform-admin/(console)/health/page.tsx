import type { Metadata } from "next";
import HealthPanel from "@/components/platform/HealthPanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "System health" };

export default function Page() {
  return <HealthPanel />;
}
