import type { Metadata } from "next";
import ImportedMessages from "@/components/chatImports/ImportedMessages";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Imported messages" };

export default function Page() {
  return <ImportedMessages />;
}
