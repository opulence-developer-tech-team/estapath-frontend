"use client";

import { useEffect } from "react";
import { useSelector } from "react-redux";
import { useHttp } from "@/hooks/useHttp";
import { openMessages } from "@/lib/openMessages";
import { messagesApi } from "@/constants/today";
import { RootState } from "@/store/redux";
import { answerBody } from "@/utils/message";
import { HttpMethod } from "@/utils/enum";

// Answers given while offline, sent once the phone is back online (15 §12).
export const useKeptAnswers = (onSaved: () => void) => {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const { sendHttpRequest } = useHttp();
  useEffect(() => {
    if (!userId) return;
    const flush = async () => {
      for (const kept of openMessages.of(userId)) {
        if (!kept.answered) continue;
        const { answer, followUp } = kept.answered;
        await sendHttpRequest({
          requestConfig: { url: `${messagesApi(kept.buyer.id)}/answer`, method: HttpMethod.Post, body: answerBody(kept.key, answer, followUp, kept) },
          successRes: () => {
            openMessages.forget(kept.key);
            onSaved();
          },
          errorRes: (response) => {
            // Refused (the follow-up changed): asked again on this page.
            if (response.status < 500) openMessages.keep({ ...kept, answered: undefined });
            return false;
          },
        });
      }
    };
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [userId, sendHttpRequest, onSaved]);
};
