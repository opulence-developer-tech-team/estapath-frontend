"use client";

import { useState } from "react";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import FollowUpPicker from "@/components/today/FollowUpPicker";
import { useFollowUp } from "@/hooks/useFollowUp";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { todayContent } from "@/resources/today";
import { FollowUpInput, RowSheetProps } from "@/types/today";
import { ButtonVariant, CallDirection, CallOutcome, HttpMethod, MessageResponse } from "@/utils/enum";

// Opened with the phone's dialler: how the call went. Answered completes the
// follow-up and sets the next in the same save; no answer is only logged
// (15 §4.1).
export default function CallSheet({ row, data, onDone, onStale }: RowSheetProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const followUp = useFollowUp(data.followUp);
  const [startedAt] = useState(() => new Date().toISOString());

  const log = (outcome: CallOutcome, next?: FollowUpInput) =>
    sendHttpRequest({
      requestConfig: {
        url: `${buyerApi(row.buyer.id)}/calls`,
        method: HttpMethod.Post,
        body: { direction: CallDirection.Outbound, outcome, startedAt, ...(data.purpose && { purpose: data.purpose }), ...(next && { followUp: next }) },
      },
      successRes: () => (outcome === CallOutcome.Answered ? onDone(todayContent.answeredSaved) : onDone(todayContent.noAnswerSaved, true)),
      errorRes: (response) => {
        if (response.data?.message === MessageResponse.FollowUpChanged) onStale();
      },
    });

  const answered = () => {
    const next = followUp.read();
    if (next) log(CallOutcome.Answered, next);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-c14 text-c5b6b80">{todayContent.callNote}</p>
      <FollowUpPicker state={followUp} />
      <FormError message={error} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Button isLoading={isLoading} onClick={answered}>
          {todayContent.answered}
        </Button>
        <Button variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => log(CallOutcome.NoAnswer)}>
          {todayContent.noAnswer}
        </Button>
      </div>
      {data.contact.phoneE164 && (
        <ButtonLink href={`tel:${data.contact.phoneE164}`} external variant={ButtonVariant.Secondary}>
          {todayContent.callNow}
        </ButtonLink>
      )}
    </div>
  );
}
