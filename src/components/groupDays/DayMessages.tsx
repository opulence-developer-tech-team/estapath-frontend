"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import PaperGate from "@/components/issuedReceipts/PaperGate";
import PaperText from "@/components/issuedReceipts/PaperText";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import Sheet from "@/components/shared/Sheet";
import SentSheet from "@/components/today/SentSheet";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { useKeptAnswers } from "@/hooks/useKeptAnswers";
import { openMessages } from "@/lib/openMessages";
import { groupDayBuyerApi } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { RootState } from "@/store/redux";
import { DayMessageData, DayMessagesProps } from "@/types/groupDay";
import { SentQuestion } from "@/types/today";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { checkedLately } from "@/utils/message";

// The message for one buyer about a group day, sent from the person's own
// phone, or "I've told them" (17 §B5, §B6).
const Ready = ({ dayId, person, onAsk, onChanged }: { dayId: string; person: NonNullable<DayMessagesProps["person"]>; onAsk: (question: SentQuestion) => void; onChanged: DayMessagesProps["onChanged"] }) => {
  const [data, setData] = useState<DayMessageData | null>(null);
  const readAt = useRef(0);
  const { sendHttpRequest, error } = useHttp();
  const telling = useHttp();
  const snackbar = useSnackbar();
  const load = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: `${groupDayBuyerApi(dayId, person.id)}/message`, method: HttpMethod.Get },
        successRes: (res) => {
          readAt.current = Date.now();
          setData(res.data.data as DayMessageData);
        },
        errorRes: () => {
          setData(null);
          return false;
        },
      }),
    [sendHttpRequest, dayId, person.id]
  );
  useEffect(() => {
    void load();
  }, [load]);
  // The words hold a date and a place: read again when they are a minute old.
  const isFresh = () => {
    if (checkedLately(readAt.current)) return true;
    snackbar.show({ message: groupDaysContent.checking });
    void load();
    return false;
  };
  const told = () =>
    telling.sendHttpRequest({
      requestConfig: { url: `${groupDayBuyerApi(dayId, person.id)}/told`, method: HttpMethod.Post, body: { version: data!.dayVersion } },
      successRes: () => onChanged(groupDaysContent.toldSaved),
    });

  if (!data) return error ? <FormError message={error} /> : <LoadingState message={groupDaysContent.messageLoading} />;
  const { message, dayVersion, isToTell } = data;
  return (
    <>
      {message.optedOut ? (
        <p className="text-c16 text-cb42318">{groupDaysContent.cannotMessage}</p>
      ) : (
        <>
          {!message.whatsapp && <p className="text-c16 text-c334155">{groupDaysContent.cannotMessageNumber}</p>}
          {message.phoneE164 && <PaperGate buyer={person} message={message} buyerAsked={false} onBuyerAsked={() => undefined} />}
          <PaperText paper={{ buyer: person, ref: { inspectionDayId: dayId, dayVersion } }} message={message} isFresh={isFresh} onAsk={onAsk} buyerAsked={false} />
        </>
      )}
      {isToTell && (
        <div className="flex flex-col gap-2 border-t border-cf1f5f9 pt-4">
          <p className="text-c14 text-c5b6b80">{groupDaysContent.toldThemHint}</p>
          <FormError message={telling.error} />
          <Button variant={ButtonVariant.Secondary} isLoading={telling.isLoading} onClick={told}>
            {groupDaysContent.toldThem}
          </Button>
        </div>
      )}
    </>
  );
};

export default function DayMessages({ dayId, person, onClose, onChanged }: DayMessagesProps) {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  // "Did you send it?": after sending, and again on coming back to a page the
  // phone had closed.
  const [asked, setAsked] = useState<SentQuestion | null>(() => (userId ? (openMessages.of(userId).find((row) => !row.answered && row.inspectionDayId === dayId) ?? null) : null));
  const changed = useRef(onChanged);
  useEffect(() => {
    changed.current = onChanged;
  });
  useKeptAnswers(useCallback(() => changed.current(groupDaysContent.toldSaved), []));
  const ask = (question: SentQuestion) => {
    onClose();
    setAsked(question);
  };
  return (
    <>
      <Sheet title={person ? groupDaysContent.messageTitle(person.name) : ""} open={Boolean(person)} onClose={onClose}>
        {person && <Ready key={person.id} dayId={dayId} person={person} onAsk={ask} onChanged={onChanged} />}
      </Sheet>
      <SentSheet
        question={asked}
        onClose={() => setAsked(null)}
        onAnswered={(_, __, message) => {
          setAsked(null);
          onChanged(message);
        }}
      />
    </>
  );
}
