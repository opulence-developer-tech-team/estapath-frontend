"use client";

import { SubmitEvent } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { CALL_DIRECTION_LABELS, CALL_OUTCOME_LABELS, buyersContent } from "@/resources/buyers";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { ComposerFormProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { fromZonedInput, toZonedInput } from "@/utils/format";
import { ButtonVariant, CallDirection, CallOutcome, ComposerKind, HttpMethod } from "@/utils/enum";

// The note or the call being written (TimelineComposer opens it).
export default function ComposerForm({ kind, buyerId, openedAt, onClose, onLogged, onNote, noteBack }: ComposerFormProps) {
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { sendHttpRequest, isLoading, error, setError } = useHttp();

  // Part B: the note goes into the timeline at once; the timeline saves it
  // and puts it back here if the server refuses it.
  const saveNote = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = formText(new FormData(event.currentTarget), "body");
    if (!body) {
      setError(buyersContent.noteEmpty);
      return;
    }
    setError(null);
    onClose();
    onNote(body);
  };

  const saveCall = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const minutesText = formText(form, "minutes");
    const minutes = minutesText ? Number(minutesText) : undefined;
    if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440)) {
      setError(buyersContent.callMinutesError);
      return;
    }
    const local = formText(form, "startedAt");
    sendHttpRequest({
      requestConfig: {
        url: `${buyerApi(buyerId)}/calls`,
        method: HttpMethod.Post,
        body: {
          direction: formText(form, "direction"),
          outcome: formText(form, "outcome"),
          startedAt: local ? fromZonedInput(local, timezone) : undefined,
          ...(minutes !== undefined && { durationSeconds: minutes * 60 }),
          notes: formText(form, "notes"),
        },
      },
      successRes: (res) => {
        onClose();
        onLogged(res.data.data.buyer as PublicBuyer);
      },
    });
  };

  if (kind === ComposerKind.Note) {
    return (
      <form onSubmit={saveNote} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
        <FormError message={error ?? (noteBack ? buyersContent.noteNotSaved(noteBack.error) : null)} />
        <TextArea label={buyersContent.noteLabel} placeholder={placeholders.note} hint={buyersContent.noteHint} name="body" rows={3} maxLength={5000} required autoFocus defaultValue={noteBack?.body} />
        <div className="flex gap-3">
          <Button type="submit">
            {buyersContent.saveNote}
          </Button>
          <Button type="button" variant={ButtonVariant.Secondary} onClick={onClose}>
            {buyersContent.cancel}
          </Button>
        </div>
      </form>
    );
  }
  return (
    <form onSubmit={saveCall} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
      <FormError message={error} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label={buyersContent.callDirection}
          name="direction"
          defaultValue={CallDirection.Outbound}
          options={Object.values(CallDirection).map((value) => ({ value, label: CALL_DIRECTION_LABELS[value] }))}
        />
        <Select
          label={buyersContent.callOutcome}
          name="outcome"
          defaultValue={CallOutcome.Answered}
          options={Object.values(CallOutcome).map((value) => ({ value, label: CALL_OUTCOME_LABELS[value] }))}
        />
        <Input label={buyersContent.callWhen} name="startedAt" type="datetime-local" defaultValue={openedAt ? toZonedInput(openedAt, timezone) : ""} required />
        <Input label={buyersContent.callMinutes} placeholder={placeholders.minutes} name="minutes" type="number" inputMode="numeric" min={0} max={1440} step={1} />
      </div>
      <TextArea label={buyersContent.callNotes} placeholder={placeholders.callNotes} name="notes" rows={3} maxLength={2000} />
      <div className="flex gap-3">
        <Button type="submit" isLoading={isLoading}>
          {buyersContent.saveCall}
        </Button>
        <Button type="button" variant={ButtonVariant.Secondary} onClick={onClose}>
          {buyersContent.cancel}
        </Button>
      </div>
    </form>
  );
}
