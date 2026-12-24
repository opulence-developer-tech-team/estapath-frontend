import type { Metadata } from "next";
import ChatImportDetail from "@/components/chatImports/ChatImportDetail";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "WhatsApp chat import" };

export default function Page() {
  return <ChatImportDetail />;
}
