import type { Metadata } from "next";

import CollectionsHome from "@/components/collections/CollectionsHome";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Collections" };

export default function Page() {
  return <CollectionsHome />;
}
