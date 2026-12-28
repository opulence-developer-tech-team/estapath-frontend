import PhoneText from "@/components/shared/PhoneText";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { messageContent } from "@/resources/messages";
import { PaperSendProps } from "@/types/issuedReceipt";

// Before anything leaves the phone: whose chat to choose, the hour, and for a
// buyer who asked not to be contacted, that they asked for this (17 §A6).
export default function PaperGate({ receipt, message, buyerAsked, onBuyerAsked }: Pick<PaperSendProps, "receipt" | "message"> & { buyerAsked: boolean; onBuyerAsked: (asked: boolean) => void }) {
  return (
    <div className="flex flex-col gap-2">
      {message.optedOut && (
        <div className="rounded-c12 border border-cb42318/30 bg-cfdeceb px-4 py-3">
          <p className="text-c14 wrap-break-word text-cb42318">{issuedReceiptsContent.optedOut(receipt.buyer.name)}</p>
          <label className="mt-1 flex min-h-12 cursor-pointer items-center gap-3 text-c16 font-inter-600 text-c0f172a">
            <input type="checkbox" checked={buyerAsked} onChange={(event) => onBuyerAsked(event.target.checked)} className="size-6 shrink-0 accent-c1a5c48" />
            {issuedReceiptsContent.buyerAsked}
          </label>
        </div>
      )}
      <p className="text-c16 wrap-break-word text-c0f172a">
        {issuedReceiptsContent.forChat} <strong className="font-inter-700">{receipt.buyer.name}</strong>
        {message.phoneE164 && (
          <>
            , <PhoneText e164={message.phoneE164} />
          </>
        )}
        . {issuedReceiptsContent.chooseChat}
      </p>
      {message.quietUntil && <p className="text-c14 text-c334155">{messageContent.quiet(message.quietUntil)}</p>}
    </div>
  );
}
