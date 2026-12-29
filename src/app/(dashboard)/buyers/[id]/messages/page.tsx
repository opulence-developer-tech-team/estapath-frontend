import type { Metadata } from "next";
import { Suspense } from "react";
import ImportedMessages from "@/components/chatImports/ImportedMessages";
import { readOnServer } from "@/lib/serverApi";
import { buyerApi } from "@/constants/buyer";
import { buyerChatImportsApi, buyerImportedMessagesApi } from "@/constants/chatImport";
import { ImportedMessagesData } from "@/types/chatImport";

export const metadata: Metadata = { title: "Imported messages" };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C (18 Part C): the buyer, the first 50 messages and the
// imports are read on the web server and streamed in with the page, all or
// none. Older messages, and the lists after a removal, are read in the
// browser as before.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<ImportedMessages pending />}>
      <ServerMessages params={params} />
    </Suspense>
  );
}

async function ServerMessages({ params }: PageProps) {
  const { id } = await params;
  const initial = OBJECT_ID.test(id) ? await readOnServer<ImportedMessagesData>("imported messages", [buyerApi(id), buyerImportedMessagesApi(id), buyerChatImportsApi(id)]) : null;
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <ImportedMessages key={initial?.token} initial={initial} />;
}
