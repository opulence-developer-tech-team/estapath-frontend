"use client";

import { useSelector } from "react-redux";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { openMessages } from "@/lib/openMessages";
import { messagesApi } from "@/constants/today";
import { RootState } from "@/store/redux";
import { PaperTextProps } from "@/types/issuedReceipt";
import { KeptMessage } from "@/types/today";
import { newSendKey } from "@/utils/message";
import { DraftSource, FollowUpChoice, HttpMethod, MessageChannel } from "@/utils/enum";

const NO_FOLLOW_UP = { current: null, chosen: FollowUpChoice.Keep, suggested: null, days: [] };

// A paper of ours leaving the person's own phone (17 §A6), kept and asked
// about as any message is (15 §8): nothing counts as sent without a "Yes".
export const usePaperSend = ({ paper, message, onAsk }: Pick<PaperTextProps, "paper" | "message" | "onAsk">) => {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const snackbar = useSnackbar();
  const { sendHttpRequest } = useHttp();

  // The last message first: one open question per buyer (15 §8.2). True when
  // it was asked instead.
  const askedLast = () => {
    const last = userId && openMessages.of(userId).find((row) => row.buyer.id === paper.buyer.id && !row.answered);
    if (last) onAsk(last);
    return Boolean(last);
  };

  // On the phone first: it may close the page the moment something else opens.
  const keep = (channel: MessageChannel, words: string, buyerAsked: boolean): KeptMessage | null => {
    if (!userId) return null;
    const kept: KeptMessage = {
      userId, buyer: paper.buyer, key: newSendKey(), purpose: message.purpose, channel, openedAt: new Date().toISOString(), followUp: NO_FOLLOW_UP,
      words, source: DraftSource.Template, edited: false, ...paper.ref, ...(buyerAsked && { buyerAsked }),
    };
    openMessages.keep(kept);
    return kept;
  };

  // It has left the page: the server is told, and the question is asked.
  const opened = (kept: KeptMessage) => {
    const { key, purpose, channel, words, source, edited, issuedReceiptId, statementId, inspectionDayId, dayVersion, buyerAsked } = kept;
    const telling = sendHttpRequest({
      requestConfig: { url: `${messagesApi(kept.buyer.id)}/opened`, method: HttpMethod.Post, body: { key, purpose, channel, words, source, edited, issuedReceiptId, statementId, inspectionDayId, dayVersion, buyerAsked } },
      successRes: () => undefined,
      errorRes: (response) => {
        if (response.data?.description) snackbar.show({ message: response.data.description });
        return false;
      },
    }).finally(() => openMessages.telling.delete(key));
    openMessages.telling.set(key, telling);
    onAsk(kept);
  };

  return { askedLast, keep, opened, forget: (kept: KeptMessage) => openMessages.forget(kept.key) };
};
