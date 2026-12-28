import { isAxiosError } from "axios";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import axios from "@/lib/axios";
import { waitingMarks } from "@/lib/waitingMarks";
import { groupDayBuyerApi, groupDayMarksApi } from "@/constants/groupDay";
import { IDEMPOTENCY_HEADER } from "@/constants/sale";
import { sharedContent } from "@/resources/shared";
import { RootState } from "@/store/redux";
import { MarkQuestion, WaitingMark } from "@/types/groupDay";
import { ApiErrorBody } from "@/types/http";
import { HttpMethod, InspectionStatus, MessageResponse } from "@/utils/enum";
import { DayMark } from "@/utils/paperEnum";
import { newIdempotencyKey } from "@/utils/idempotency";

const TRY_AGAIN_MS = 15_000;
// Answers that say nothing about the mark itself: it keeps waiting.
const NOT_NOW = [401, 408, 425, 429];
// What a mark makes of the visit: what its undo says it saw.
const MARKED_AS = { [DayMark.Came]: InspectionStatus.Completed, [DayMark.DidNotCome]: InspectionStatus.NoShow };
const post = (url: string, data: unknown) => axios.request({ url: `/api/v1${url}`, method: HttpMethod.Post, headers: { [IDEMPOTENCY_HEADER]: newIdempotencyKey() }, data });

/**
 * One tap marks (17 §B4). The tap is kept on the phone first, then sent; it
 * says "saved" only after the server's answer. With no signal it waits, and is
 * sent again when the signal returns, when the page is opened, and every 15
 * seconds between. The phone says how long ago the tap was, never when.
 */
export const useGateMarks = (dayId: string, onSaved: (buyerIds: string[]) => void) => {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const all = useSyncExternalStore(waitingMarks.subscribe, waitingMarks.read, waitingMarks.none);
  const mine = all.filter((mark) => mark.userId === userId);
  const [questions, setQuestions] = useState<MarkQuestion[]>([]);
  const sending = useRef(false);
  // The mark on its way now, and those undone while they were: the server may
  // have saved such a mark, so it is taken back there as well.
  const onItsWay = useRef<string | null>(null);
  const undone = useRef(new Set<string>());
  const saved = useRef(onSaved);
  useEffect(() => {
    saved.current = onSaved;
  });

  const send = useCallback(async () => {
    if (sending.current || !userId) return;
    sending.current = true;
    const done: string[] = [];
    // Undone on its way: the page is read again, for what the server has.
    let isUndone = false;
    try {
      const next = () => waitingMarks.read().find((mark) => mark.userId === userId && !mark.refused);
      for (let mark: WaitingMark | undefined = next(); mark; mark = next()) {
        const { key, buyerId, seen, tappedAt } = mark;
        try {
          onItsWay.current = key;
          await post(groupDayMarksApi(mark.dayId), { buyerId, mark: mark.mark, seen, tappedAgoMs: Math.max(0, Date.now() - tappedAt) });
          onItsWay.current = null;
          waitingMarks.remove(key);
          if (undone.current.has(key)) await post(`${groupDayBuyerApi(mark.dayId, buyerId)}/undo`, { seen: MARKED_AS[mark.mark] });
          else if (mark.dayId === dayId) done.push(buyerId);
        } catch (caught) {
          const answer = isAxiosError<ApiErrorBody>(caught) ? caught.response : undefined;
          if (undone.current.has(key)) break;
          if (!answer || answer.status >= 500 || NOT_NOW.includes(answer.status) || answer.data?.message === MessageResponse.Conflict) break;
          const text = answer.data?.description ?? sharedContent.genericError;
          if (answer.data?.message === MessageResponse.MarkedAlready && mark.dayId === dayId) {
            const question: MarkQuestion = { buyerId, mark: mark.mark, seen: answer.data.data?.status as InspectionStatus, text };
            waitingMarks.remove(key);
            setQuestions((now) => [...now, question]);
          } else waitingMarks.refuse(key, text);
        } finally {
          onItsWay.current = null;
          if (undone.current.delete(key)) isUndone = true;
        }
      }
    } finally {
      sending.current = false;
      if (done.length || isUndone) saved.current(done);
    }
  }, [userId, dayId]);

  useEffect(() => {
    const visible = () => document.visibilityState === "visible" && void send();
    void send();
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    const timer = window.setInterval(visible, TRY_AGAIN_MS);
    return () => {
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(timer);
    };
  }, [send]);

  const tap = (buyerId: string, mark: DayMark, seen: InspectionStatus) => {
    if (!userId) return;
    waitingMarks.put({ key: newIdempotencyKey(), userId, dayId, buyerId, mark, seen, tappedAt: Date.now() });
    void send();
  };

  const forget = (key: string) => {
    if (onItsWay.current === key) undone.current.add(key);
    waitingMarks.remove(key);
  };

  return {
    tap,
    waiting: mine.filter((mark) => mark.dayId === dayId && !mark.refused),
    // Every day's: a refused mark is never lost because another day is open.
    refused: mine.filter((mark) => mark.refused),
    forget,
    question: questions[0],
    answer: (change: boolean) => {
      const [question] = questions;
      setQuestions((now) => now.slice(1));
      if (change) tap(question.buyerId, question.mark, question.seen);
      else saved.current([]);
    },
  };
};
