"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import MessagePanel from "@/components/today/MessagePanel";
import SentSheet, { useKeptAnswers } from "@/components/today/SentSheet";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useOpenRow } from "@/hooks/useOpenRow";
import { openMessages } from "@/lib/openMessages";
import { messageContent } from "@/resources/messages";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { MessageCardProps, PublicBuyer } from "@/types/buyer";
import { SentQuestion } from "@/types/today";
import { ButtonVariant } from "@/utils/enum";

const Panel = ({ buyer, onAsk }: { buyer: PublicBuyer; onAsk: (question: SentQuestion) => void }) => {
  const state = useOpenRow(buyer.id);
  if (!state.data) return state.error ? <FormError message={state.error} /> : <LoadingState message={todayContent.opening} />;
  if (!state.data.message) return <p className="text-c16 text-c334155">{todayContent.noMessage}</p>;
  return <MessagePanel buyer={{ id: buyer.id, name: buyer.name }} message={state.data.message} state={state} onAsk={onAsk} />;
};

// A message from the buyer's page: any kind that fits them now, also the
// instalment that is due soon or today, which isn't on the daily list (15
// §15, answer 3). Read only when asked for: the page opens as fast as before.
export default function MessageCard({ buyer, onLogged }: MessageCardProps) {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const snackbar = useSnackbar();
  const [writing, setWriting] = useState(false);
  const [asked, setAsked] = useState<SentQuestion | null>(null);
  const [waiting, setWaiting] = useState<SentQuestion | null>(null);

  // The phone closed this page while WhatsApp was open: asked on coming back.
  useEffect(() => {
    if (!userId) return;
    const kept = openMessages.of(userId).find((row) => row.buyer.id === buyer.id && !row.answered) ?? null;
    // Known only in the browser, after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setWaiting(kept);
    setAsked(kept);
  }, [userId, buyer.id]);
  useKeptAnswers(useCallback(() => onLogged(), [onLogged]));

  return (
    <BuyerCard id="buyer-message" title={messageContent.cardTitle}>
      {writing ? (
        <Panel
          buyer={buyer}
          onAsk={(question) => {
            setWaiting(question);
            setAsked(question);
          }}
        />
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto" onClick={() => setWriting(true)}>
            {messageContent.writeOne}
          </Button>
        </div>
      )}
      {waiting && (
        <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto sm:self-start" onClick={() => setAsked(waiting)}>
          {messageContent.question(buyer.name)}
        </Button>
      )}
      <SentSheet
        question={asked}
        onClose={() => setAsked(null)}
        onAnswered={(_, sent, message) => {
          setAsked(null);
          setWaiting(null);
          snackbar.show({ message });
          if (sent) {
            setWriting(false);
            onLogged();
          }
        }}
      />
    </BuyerCard>
  );
}
