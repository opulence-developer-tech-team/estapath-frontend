import type { Metadata } from "next";
import PlatformActivity from "@/components/activity/PlatformActivity";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Platform log" };

export default function Page() {
  return <PlatformActivity />;
}
