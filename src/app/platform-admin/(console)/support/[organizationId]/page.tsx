import type { Metadata } from "next";
import SupportTeamView from "@/components/platform/SupportTeamView";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Support view" };

export default function Page() {
  return <SupportTeamView />;
}
