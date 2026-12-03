import type { Metadata } from "next";
import HomePanel from "@/components/dashboard/HomePanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <HomePanel />;
}
