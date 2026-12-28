import { useCallback, useEffect, useRef, useState } from "react";
import { DRAFT_WAIT_MS, draftApi } from "@/constants/today";
import { useHttp } from "@/hooks/useHttp";
import { DraftAnswer, MessageDraftState, RowMessage } from "@/types/today";
import { DraftState, HttpMethod } from "@/utils/enum";

const NONE: DraftAnswer = { draft: null, used: false, waited: false };

/**
 * Estapath AI's wording for the message on the page (15 §10). The plain
 * message is there from the start. The AI's words take its place only if the
 * person has touched nothing and it came in time; otherwise they are offered.
 */
export const useMessageDraft = (buyerId: string, message: RowMessage, onRefused: () => void): MessageDraftState => {
  const { sendHttpRequest } = useHttp();
  const { purpose, language, text } = message;
  // The plain words change with the facts (a payment, a new day): the AI's
  // are then for facts that are gone, so they are asked for again.
  const slot = `${purpose}:${language}`;
  const key = `${slot}:${text}`;
  const [answers, setAnswers] = useState<Record<string, DraftAnswer>>({});
  const asked = useRef(new Set<string>());
  const touched = useRef(new Set<string>());
  // Counts the times the AI's words took the message's place by themselves,
  // and how many of those the person has had time to see.
  const [swaps, setSwaps] = useState(0);
  const [seenSwaps, setSeenSwaps] = useState(0);

  useEffect(() => {
    if (asked.current.has(key)) return;
    asked.current.add(key);
    const settle = (change: (current?: DraftAnswer) => DraftAnswer) => setAnswers((current) => ({ ...current, [key]: change(current[key]) }));
    window.setTimeout(() => settle((current) => current ?? { ...NONE, waited: true }), DRAFT_WAIT_MS);
    const startedAt = Date.now();
    void sendHttpRequest({
      requestConfig: { url: draftApi(buyerId), method: HttpMethod.Post, body: { purpose, language } },
      successRes: (res) => {
        const { draft } = res.data.data as Pick<DraftAnswer, "draft">;
        const used = draft !== null && !touched.current.has(slot) && Date.now() - startedAt < DRAFT_WAIT_MS;
        settle(() => ({ draft, used, waited: false }));
        // In the same render as the words: never new words with a live button.
        if (used) setSwaps((count) => count + 1);
      },
      // The buyer asked not to be contacted, or the message no longer fits.
      errorRes: (response) => {
        settle(() => NONE);
        if (response.status === 409) onRefused();
        return false;
      },
    }).finally(() => settle((current) => current ?? NONE));
  }, [sendHttpRequest, buyerId, key, slot, purpose, language, onRefused]);

  useEffect(() => {
    if (swaps === 0) return;
    const timer = window.setTimeout(() => setSeenSwaps(swaps), SWAP_GUARD_MS);
    return () => window.clearTimeout(timer);
  }, [swaps]);

  const answer = answers[key];
  const use = useCallback((used: boolean) => setAnswers((current) => (current[key] ? { ...current, [key]: { ...current[key], used } } : current)), [key]);
  const touch = useCallback(() => void touched.current.add(slot), [slot]);

  const state = !answer ? DraftState.Asking : !answer.draft ? DraftState.None : answer.used ? DraftState.Used : DraftState.Offered;
  return { state, draft: answer?.draft ?? null, use, touch, justSwapped: swaps !== seenSwaps };
};

// A finger already on its way must not send words nobody has read: Send and
// Copy are off for this long, and look it.
const SWAP_GUARD_MS = 600;

/** The next row's wording, asked for while this one is being read (15 §10). */
export const useDraftAhead = (buyerId: string | undefined, ready: boolean) => {
  const { sendHttpRequest } = useHttp();
  const asked = useRef<string>(undefined);
  useEffect(() => {
    if (!buyerId || !ready || asked.current === buyerId) return;
    asked.current = buyerId;
    void sendHttpRequest({ requestConfig: { url: draftApi(buyerId), method: HttpMethod.Post, body: {} }, successRes: () => undefined, errorRes: () => false });
  }, [sendHttpRequest, buyerId, ready]);
};
