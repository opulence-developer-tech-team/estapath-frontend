import type { Metadata } from "next";
import SecuritySettings from "@/components/settings/SecuritySettings";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return <SecuritySettings />;
}
