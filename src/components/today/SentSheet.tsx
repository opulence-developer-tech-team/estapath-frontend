"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Sheet from "@/components/shared/Sheet";
import FollowUpPicker from "@/components/today/FollowUpPicker";
import { useFollowUp } from "@/hooks/useFollowUp";
import { useHttp } from "@/hooks/useHttp";
import { openMessages } from "@/lib/openMessages";
import { messagesApi, openRowApi } from "@/constants/today";
import { CHANNEL_NAMES, messageContent } from "@/resources/messages";
import { RootState } from "@/store/redux";
import { FollowUp, FollowUpInput, OpenRowData, SentQuestion, SentSheetProps } from "@/types/today";
import { formatInZone } from "@/utils/format";
import { answerBody } from "@/utils/message";
import { ButtonVariant, HttpMethod, MessageAnswer, MessageResponse } from "@/utils/enum";

const Answer = ({ question, followUp, onStale, onAnswered }: { question: SentQuestion; followUp: FollowUp; onStale: () => void; onAnswered: SentSheetProps["onAnswered"] }) => {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const { sendHttpRequest, error } = useHttp();
  const [sending, setSending] = useState<MessageAnswer | null>(null);
  const next = useFollowUp(followUp);

  const send = async (answer: MessageAnswer, chosen?: FollowUpInput) => {
    setSending(answer);
    const kept = openMessages.find(question.key);
    // Written down before it is sent, so it isn't lost with the network.
    if (kept) openMessages.keep({ ...kept, answered: { answer, followUp: chosen } });
    await openMessages.telling.get(question.key);
    const outcome = { saved: false, refused: false };
    await sendHttpRequest({
      requestConfig: { url: `${messagesApi(question.buyer.id)}/answer`, method: HttpMethod.Post, body: answerBody(question.key, answer, chosen, kept) },
      successRes: () => {
        outcome.saved = true;
      },
      errorRes: (response) => {
        // A 503 has an answer, but nothing was refused: it is tried again.
        outcome.refused = response.status < 500;
        if (response.data?.message === MessageResponse.FollowUpChanged) onStale();
      },
    });
    setSending(null);
    const sent = answer === MessageAnswer.Sent;
    if (outcome.saved) {
      openMessages.forget(question.key);
      onAnswered(question, sent, sent ? messageContent.sentSaved : messageContent.notSentSaved);
    } else if (outcome.refused || !kept) {
      if (kept) openMessages.keep(kept);
    } else {
      onAnswered(question, sent, messageContent.keptOffline);
    }
  };

  const yes = () => {
    const chosen = next.read();
    if (chosen) void send(MessageAnswer.Sent, chosen);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-c14 text-c5b6b80">{messageContent.openedLine(CHANNEL_NAMES[question.channel], formatInZone(question.openedAt, organization?.timezone, organization?.locale))}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button isLoading={sending === MessageAnswer.Sent} disabled={sending !== null} onClick={yes}>
          {messageContent.yes}
        </Button>
        <Button variant={ButtonVariant.Secondary} isLoading={sending === MessageAnswer.NotSent} disabled={sending !== null} onClick={() => void send(MessageAnswer.NotSent)}>
          {messageContent.notSent}
        </Button>
      </div>
      <FormError message={error} />
      <FollowUpPicker state={next} />
    </div>
  );
};

// "Did you send it?" (15 §8.1). Nothing is logged because a link was opened:
// only this answer logs a message, with the next follow-up already chosen.
export default function SentSheet({ question, onAnswered, onClose }: SentSheetProps) {
  const { sendHttpRequest } = useHttp();
  // Read again when somebody changed the follow-up meanwhile.
  const [fresh, setFresh] = useState<{ key: string; followUp: FollowUp } | null>(null);
  const followUp = question && (fresh?.key === question.key ? fresh.followUp : question.followUp);

  const readAgain = () => {
    if (!question) return;
    void sendHttpRequest({
      requestConfig: { url: openRowApi(question.buyer.id), method: HttpMethod.Get, params: { purpose: question.purpose } },
      successRes: (res) => {
        const data = res.data.data as OpenRowData;
        setFresh({ key: question.key, followUp: data.question?.followUp ?? data.message?.followUp ?? data.followUp });
      },
    });
  };

  return (
    <Sheet title={question ? messageContent.question(question.buyer.name) : ""} open={question !== null} onClose={onClose}>
      {question && followUp && <Answer key={`${question.key}:${JSON.stringify(followUp.current)}`} question={question} followUp={followUp} onStale={readAgain} onAnswered={onAnswered} />}
    </Sheet>
  );
}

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
