"use client";

import { ComponentType, useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useKeptAnswers } from "@/hooks/useKeptAnswers";
import { openMessages } from "@/lib/openMessages";
import { messageContent } from "@/resources/messages";
import { sharedContent } from "@/resources/shared";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { MessageCardProps, MessageWriterProps } from "@/types/buyer";
import { SentQuestion } from "@/types/today";
import { ButtonVariant } from "@/utils/enum";

// A message from the buyer's page: any kind that fits them now, also the
// instalment that is due soon or today, which isn't on the daily list (15
// §15, answer 3). Neither its data nor its scripts (13.8 KB, about 0.2 s of a
// phone's first visit) are loaded until it is asked for (doc 10 §8.16).
export default function MessageCard({ buyer, onLogged }: MessageCardProps) {
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const snackbar = useSnackbar();
  const [writing, setWriting] = useState(false);
  const [asked, setAsked] = useState<SentQuestion | null>(null);
  const [waiting, setWaiting] = useState<SentQuestion | null>(null);
  const [Writer, setWriter] = useState<ComponentType<MessageWriterProps> | null>(null);
  const [failed, setFailed] = useState(false);

  // The first tap, or a question left open, brings the scripts. Offline they
  // can't come: said here, and the button stays for another try.
  const needed = writing || asked !== null;
  useEffect(() => {
    if (!needed || Writer) return;
    let current = true;
    import("@/components/buyers/MessageWriter").then(
      (module) => current && setWriter(() => module.default),
      () => {
        if (!current) return;
        setFailed(true);
        setWriting(false);
        setAsked(null);
      }
    );
    return () => {
      current = false;
    };
  }, [needed, Writer]);
  const write = () => {
    setFailed(false);
    setWriting(true);
  };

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
        !Writer && <LoadingState message={todayContent.opening} />
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button variant={ButtonVariant.Secondary} className="w-full sm:w-auto" onClick={write}>
            {messageContent.writeOne}
          </Button>
        </div>
      )}
      <FormError message={failed ? sharedContent.networkError : null} />
      {Writer && (
        <Writer
          buyer={buyer}
          writing={writing}
          asked={asked}
          onAsk={(question) => {
            setWaiting(question);
            setAsked(question);
          }}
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
      )}
      {waiting && (
        <Button
          variant={ButtonVariant.Secondary}
          className="w-full sm:w-auto sm:self-start"
          onClick={() => {
            setFailed(false);
            setAsked(waiting);
          }}
        >
          {messageContent.question(buyer.name)}
        </Button>
      )}
    </BuyerCard>
  );
}
