"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { CHAT_POLL_MS, chatImportApi, chatPollDelay } from "@/constants/chatImport";
import { ChatImportAnswer } from "@/types/chatImport";
import { HttpMethod } from "@/utils/enum";

// The chat import named in the address (/buyers/[id]/chat-import/[importId]).
// While its messages are saved or read it is read again every CHAT_POLL_MS;
// a failed check waits longer each time (as useImport) and says
// "Reconnecting…". Only "not found" or "not allowed" stops it.
export const useChatImport = () => {
  const { id: buyerId, importId } = useParams<{ id: string; importId: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [answer, setAnswer] = useState<ChatImportAnswer | null>(null);
  const [failures, setFailures] = useState(0);
  const [stopped, setStopped] = useState(false);

  const refresh = useCallback(() => {
    const outcome = { ok: false };
    return sendHttpRequest({
      requestConfig: { url: chatImportApi(importId), method: HttpMethod.Get },
      successRes: (res) => {
        outcome.ok = true;
        setAnswer(res.data.data as ChatImportAnswer);
      },
      errorRes: (res) => {
        if (res.status >= 400 && res.status < 500) setStopped(true);
      },
    }).then(() => setFailures((count) => (outcome.ok ? 0 : count + 1)));
  }, [sendHttpRequest, importId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const working = Boolean(answer?.chatImport.working);
  useEffect(() => {
    if (stopped || (!working && failures === 0)) return;
    const timer = setTimeout(() => void refresh(), failures ? chatPollDelay(failures) : CHAT_POLL_MS);
    return () => clearTimeout(timer);
  }, [working, answer, failures, stopped, refresh]);

  const reconnecting = failures > 0 && !stopped && answer !== null;
  return { buyerId, importId, answer, setAnswer, refresh, error: reconnecting ? null : error, reconnecting };
};
