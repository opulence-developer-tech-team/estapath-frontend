import type { Metadata } from "next";
import EstateAboutTab from "@/components/estates/EstateAboutTab";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "About the estate" };

export default function Page() {
  return <EstateAboutTab />;
}
