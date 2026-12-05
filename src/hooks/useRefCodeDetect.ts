"use client";

import { useEffect, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { CAMPAIGN_DETECT_API, DETECT_DELAY_MS } from "@/constants/campaign";
import { RefCodeMatch } from "@/types/campaign";
import { HttpMethod } from "@/utils/enum";

// The campaigns a pasted message mentions ("[ref TK-07]"), checked once
// typing pauses. Messages without "ref" aren't sent.
export const useRefCodeDetect = (text: string) => {
  const { sendHttpRequest, isLoading } = useHttp();
  const [result, setResult] = useState<{ text: string; matches: RefCodeMatch[] } | null>(null);
  const trimmed = text.trim();
  const worthChecking = /\bref\b/i.test(trimmed);

  useEffect(() => {
    if (!worthChecking) return;
    const timer = window.setTimeout(
      () =>
        sendHttpRequest({
          requestConfig: { url: CAMPAIGN_DETECT_API, method: HttpMethod.Post, body: { text: trimmed } },
          successRes: (res) => setResult({ text: trimmed, matches: res.data.data.matches as RefCodeMatch[] }),
          errorRes: () => false,
        }),
      DETECT_DELAY_MS
    );
    return () => window.clearTimeout(timer);
  }, [sendHttpRequest, trimmed, worthChecking]);

  // Only the answer for what's in the box now counts.
  const current = worthChecking && result?.text === trimmed ? result.matches : null;
  return { matches: current, checked: !worthChecking ? Boolean(trimmed) : current !== null, isLoading };
};
