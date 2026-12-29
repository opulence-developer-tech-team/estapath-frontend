import type { Metadata } from "next";
import { Suspense } from "react";
import ChatImportDetail from "@/components/chatImports/ChatImportDetail";
import { readOnServer } from "@/lib/serverApi";
import { chatImportApi } from "@/constants/chatImport";
import { ChatImportAnswer } from "@/types/chatImport";

export const metadata: Metadata = { title: "WhatsApp chat import" };

interface PageProps {
  params: Promise<{ id: string; importId: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C (18 Part C): the import and its proposals are read on the
// web server and streamed in with the page. While a chat is still being
// saved or read, the browser keeps checking from there, as before.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<ChatImportDetail pending />}>
      <ServerChatImport params={params} />
    </Suspense>
  );
}

async function ServerChatImport({ params }: PageProps) {
  const { importId } = await params;
  const initial = OBJECT_ID.test(importId) ? await readOnServer<[ChatImportAnswer]>("chat import", [chatImportApi(importId)]) : null;
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <ChatImportDetail key={initial?.token} initial={initial} />;
}
