"use client";

import { useState } from "react";
import PaperGate from "@/components/issuedReceipts/PaperGate";
import PaperText from "@/components/issuedReceipts/PaperText";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { issuedReceiptToldApi } from "@/constants/payment";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { IssuedReceipt, PaperSendProps } from "@/types/issuedReceipt";
import { receiptToSend } from "@/utils/paper";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// A buyer holds a receipt that is no longer true: the message to send them,
// or "I've told them" for a call or a visit (17 §A2, correction 4).
export default function ReceiptTell({ receipt, hint, onTold, ...rest }: Omit<PaperSendProps, "paper"> & { receipt: IssuedReceipt; hint: string; onTold: () => void }) {
  const { message } = rest;
  const props = { ...rest, paper: receiptToSend(receipt) };
  const [buyerAsked, setBuyerAsked] = useState(false);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const snackbar = useSnackbar();
  const told = () =>
    sendHttpRequest({
      requestConfig: { url: issuedReceiptToldApi(receipt.id), method: HttpMethod.Post },
      successRes: () => {
        snackbar.show({ message: issuedReceiptsContent.toldSaved });
        onTold();
      },
      onTimeout: onTold,
    });
  return (
    <section aria-label={issuedReceiptsContent.tellTitle} className="flex flex-col gap-4 rounded-c12 border border-cb42318/30 bg-cffffff p-4 shadow-card sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-c18 font-inter-700 text-c0f172a">{issuedReceiptsContent.tellTitle}</h2>
        <p className="text-c16 font-inter-600 tabular-nums wrap-break-word text-cb42318">{issuedReceiptsContent.holds(receipt.buyer.name, receipt.number)}</p>
        <p className="text-c14 text-c334155">{hint}</p>
      </div>
      <PaperGate buyer={receipt.buyer} message={message} buyerAsked={buyerAsked} onBuyerAsked={setBuyerAsked} />
      <PaperText {...props} buyerAsked={buyerAsked} onSent={() => setBuyerAsked(false)} />
      <FormError message={error} />
      <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto sm:self-start" isLoading={isLoading} onClick={told}>
        {issuedReceiptsContent.told}
      </Button>
    </section>
  );
}
