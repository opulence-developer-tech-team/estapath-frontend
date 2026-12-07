import type { Metadata } from "next";
import EstateAiTab from "@/components/estates/EstateAiTab";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Estapath AI" };

export default function Page() {
  return <EstateAiTab />;
}
