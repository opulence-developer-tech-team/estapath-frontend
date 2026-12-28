"use client";

import { useState } from "react";
import PaperGate from "@/components/issuedReceipts/PaperGate";
import PaperText from "@/components/issuedReceipts/PaperText";
import PaperDownload from "@/components/issuedReceipts/PaperDownload";
import Button from "@/components/shared/Button";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { usePaperSend } from "@/hooks/usePaperSend";
import { useReceiptFile } from "@/hooks/useReceiptFile";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { PaperSendProps } from "@/types/issuedReceipt";
import { ButtonVariant, MessageChannel } from "@/utils/enum";

const canShare = (file: File) => typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

// Share a receipt or a statement (17 §A6): the phone's own share sheet with the file, else
// Download; and the same paper as text. The share sheet never says which
// chat was chosen, so the buyer is named above the button and the question is
// asked after it. A cancelled share asks nothing.
// `whenChanged`: shown when the server no longer stands behind the file.
export default function PaperShare({ whenChanged, ...props }: PaperSendProps & { whenChanged?: React.ReactNode }) {
  const { paper, message, isFresh } = props;
  const loaded = useReceiptFile(paper.fileUrl, paper.fileName);
  const { file } = loaded;
  const [buyerAsked, setBuyerAsked] = useState(false);
  const [isTexting, setIsTexting] = useState(false);
  const snackbar = useSnackbar();
  const { askedLast, keep, opened, forget } = usePaperSend(props);
  const isOff = message.optedOut && !buyerAsked;
  const shares = !file || canShare(file);

  const share = async () => {
    if (!file || !isFresh() || askedLast()) return;
    const kept = keep(MessageChannel.Shared, paper.headline, buyerAsked);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (kept) forget(kept);
      if ((error as DOMException).name !== "AbortError") snackbar.show({ message: issuedReceiptsContent.shareFailed });
      return;
    }
    if (kept) opened(kept);
    setBuyerAsked(false);
  };

  if (loaded.isRefused && whenChanged) return whenChanged;
  return (
    <div className="flex flex-col gap-4">
      <PaperGate buyer={paper.buyer} message={message} buyerAsked={buyerAsked} onBuyerAsked={setBuyerAsked} />
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {shares && !loaded.failed && (
          <Button className="w-full sm:w-auto" disabled={!file || isOff} onClick={() => void share()}>
            {file ? paper.shareLabel : issuedReceiptsContent.preparing}
          </Button>
        )}
        {(file || loaded.failed) && <PaperDownload paper={paper} loaded={loaded} variant={shares ? ButtonVariant.Secondary : ButtonVariant.Primary} />}
        {message.texts.length > 0 && (
          <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto" aria-expanded={isTexting} onClick={() => setIsTexting(!isTexting)}>
            {issuedReceiptsContent.asText}
          </Button>
        )}
      </div>
      {!shares && <p className="text-c14 text-c334155">{issuedReceiptsContent.noShare}</p>}
      {isTexting && (
        <div className="flex flex-col gap-2">
          <p className="text-c14 text-c334155">{issuedReceiptsContent.asTextHint}</p>
          <PaperText {...props} buyerAsked={buyerAsked} onSent={() => setBuyerAsked(false)} />
        </div>
      )}
    </div>
  );
}
