import type { Metadata } from "next";
import { Suspense } from "react";
import CollectionsHome from "@/components/collections/CollectionsHome";
import { readOnServer } from "@/lib/serverApi";
import { COLLECTIONS_API } from "@/constants/collections";
import { CollectionsData } from "@/types/collections";

export const metadata: Metadata = { title: "Collections" };

// Doc 10 §8 design C: the figures are read on the web server and streamed in
// with the page; until they arrive the heading and skeleton show. If the
// server can't read them, CollectionsHome reads them in the browser as before.
export default function Page() {
  return (
    <Suspense fallback={<CollectionsHome pending />}>
      <ServerCollections />
    </Suspense>
  );
}

async function ServerCollections() {
  const initial = await readOnServer<[CollectionsData]>("collections", [COLLECTIONS_API.SUMMARY]);
  // Keyed by the read: an in-app tap's new answer mounts a new screen, so it
  // is used, not read again in the browser (see the dashboard page).
  return <CollectionsHome key={initial?.token} initial={initial} />;
}
