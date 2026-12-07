"use client";

import { useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { aiSuggestionApi } from "@/constants/estate";
import { aiContent } from "@/resources/ai";
import { placeholders } from "@/resources/placeholders";
import { SuggestionCardProps } from "@/types/ai";
import { ButtonVariant, HttpMethod, IconName } from "@/utils/enum";

// One question Estapath AI suggests: marked as the AI's (violet, sparkle and
// words), with Accept, Edit and Reject. Nothing changes until a person
// decides.
export default function SuggestionCard({ suggestion, onDecided }: SuggestionCardProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [editing, setEditing] = useState(false);
  const [question, setQuestion] = useState(suggestion.question);

  const decide = (path: "accept" | "reject", body?: object) =>
    sendHttpRequest({ requestConfig: { url: `${aiSuggestionApi(suggestion.id)}/${path}`, method: HttpMethod.Patch, body }, successRes: onDecided });

  return (
    <li className="flex flex-col gap-3 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-4">
      <p className="inline-flex items-center gap-1.5 text-c12 font-inter-600 text-c5b21b6">
        <Icon name={IconName.Sparkle} className="size-4" />
        {aiContent.suggestedBy}
      </p>
      {editing ? (
        <Input label={aiContent.editLabel} placeholder={placeholders.aiQuestion} value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={300} autoFocus />
      ) : (
        <p className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{suggestion.question}</p>
      )}
      {suggestion.reason && (
        <p className="text-c14 text-c334155">
          <span className="font-inter-600">{aiContent.why}: </span>
          {suggestion.reason}
        </p>
      )}
      <FormError message={error} />
      <div className="grid grid-cols-3 gap-2 sm:flex">
        {editing ? (
          <>
            <Button className="col-span-2" isLoading={isLoading} onClick={() => decide("accept", { question: question.trim() })}>
              {aiContent.saveAndAccept}
            </Button>
            <Button variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => setEditing(false)}>
              {aiContent.cancel}
            </Button>
          </>
        ) : (
          <>
            <Button isLoading={isLoading} onClick={() => decide("accept", {})}>
              {aiContent.accept}
            </Button>
            <Button variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => setEditing(true)}>
              {aiContent.edit}
            </Button>
            <Button variant={ButtonVariant.Danger} disabled={isLoading} onClick={() => decide("reject")}>
              {aiContent.reject}
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
