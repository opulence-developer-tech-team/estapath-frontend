import Link from "next/link";
import Icon from "@/components/shared/Icon";
import { importedMessagesPage, newChatImportPage } from "@/constants/chatImport";
import { chatImportsContent } from "@/resources/chatImports";
import { IconName } from "@/utils/enum";

// 5d on the buyer page: the violet Estapath AI panel's "Import a WhatsApp
// chat" and "View messages". It reads nothing, so the buyer page's first
// load is unchanged (doc 10 §8, 13 §4.5); with no import yet, the messages
// page says so.
export default function BuyerChatCard({ buyerId }: { buyerId: string }) {
  return (
    <section aria-labelledby="buyer-chat-title" className="flex flex-col gap-3 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-4">
      <div className="flex flex-col gap-1">
        <h2 id="buyer-chat-title" className="inline-flex items-center gap-2 text-c16 font-inter-700 text-c5b21b6">
          <Icon name={IconName.Sparkle} className="size-5" />
          {chatImportsContent.cardTitle}
        </h2>
        <p className="text-c14 text-c334155">{chatImportsContent.cardHint}</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:flex">
        <Link
          href={newChatImportPage(buyerId)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-c12 bg-c5b21b6 px-5 text-c16 font-inter-600 text-cffffff hover:bg-c5b21b6/90"
        >
          <Icon name={IconName.Upload} className="size-5" />
          {chatImportsContent.importChat}
        </Link>
        <Link
            href={importedMessagesPage(buyerId)}
            className="inline-flex min-h-12 items-center justify-center rounded-c12 border border-c5b21b6/40 bg-cffffff px-5 text-c16 font-inter-600 text-c5b21b6"
          >
            {chatImportsContent.viewMessages}
          </Link>
      </div>
    </section>
  );
}
