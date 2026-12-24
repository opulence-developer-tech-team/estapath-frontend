import type { Metadata } from "next";
import NewChatImportForm from "@/components/chatImports/NewChatImportForm";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "Import a WhatsApp chat" };

export default function Page() {
  return <NewChatImportForm />;
}
