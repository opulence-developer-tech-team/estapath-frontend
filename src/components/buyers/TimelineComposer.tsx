"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { CALL_DIRECTION_LABELS, CALL_OUTCOME_LABELS, buyersContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { PublicBuyer, TimelineComposerProps } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { fromZonedInput, toZonedInput } from "@/utils/format";
import { cn } from "@/lib/utils";
import { ButtonVariant, CallDirection, CallOutcome, HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

enum Composer {
  Note = "note",
  Call = "call",
}

// Add a staff-only note, or log a call made or taken on a phone, to the
// buyer's timeline. Closed until the rep chooses one.
export default function TimelineComposer({ buyerId, onLogged, onNote, noteBack }: TimelineComposerProps) {
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const [open, setOpen] = useState<Composer | null>(null);
  // The call time starts at the moment the form opens, in the company's zone.
  const [openedAt, setOpenedAt] = useState("");

  // A refused note comes back into the box, with why (set while rendering,
  // React's pattern for state that follows a prop).
  const [shownBack, setShownBack] = useState(0);
  if (noteBack && noteBack.at !== shownBack) {
    setShownBack(noteBack.at);
    setOpen(Composer.Note);
  }

  const choose = (next: Composer) => {
    setError(null);
    setOpenedAt(new Date().toISOString());
    setOpen((current) => (current === next ? null : next));
  };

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
    setOpen(null);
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
        setOpen(null);
        onLogged(res.data.data.buyer as PublicBuyer);
      },
    });
  };

  const tab = (value: Composer, label: string) => (
    <button
      type="button"
      aria-expanded={open === value}
      onClick={() => choose(value)}
      className={cn(
        "inline-flex h-11 items-center rounded-full border px-4 text-c14 font-inter-600 transition-colors",
        open === value ? "border-c1a5c48 bg-c1a5c48 text-cffffff" : "border-ce2e8f0 bg-cffffff text-c334155 hover:border-c7c8ba1"
      )}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={buyersContent.addToTimeline} className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-c14 font-inter-500 text-c5b6b80">{buyersContent.addToTimeline}</span>
        {tab(Composer.Note, buyersContent.addNote)}
        {tab(Composer.Call, buyersContent.logCall)}
      </div>
      {open === Composer.Note && (
        <form key={noteBack?.at ?? 0} onSubmit={saveNote} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
          <FormError message={error ?? (noteBack ? buyersContent.noteNotSaved(noteBack.error) : null)} />
          <TextArea label={buyersContent.noteLabel} placeholder={placeholders.note} hint={buyersContent.noteHint} name="body" rows={3} maxLength={5000} required autoFocus defaultValue={noteBack?.body} />
          <div className="flex gap-3">
            <Button type="submit">
              {buyersContent.saveNote}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setOpen(null)}>
              {buyersContent.cancel}
            </Button>
          </div>
        </form>
      )}
      {open === Composer.Call && (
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
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setOpen(null)}>
              {buyersContent.cancel}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
