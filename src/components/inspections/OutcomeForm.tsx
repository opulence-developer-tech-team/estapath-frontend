"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { inspectionApi, OUTCOME_LIMITS, outcomeDraftApi } from "@/constants/inspection";
import { DROPPED_LINES, inspectionsContent } from "@/resources/inspections";
import { placeholders } from "@/resources/placeholders";
import { INTEREST_LABELS, inspectionCardContent } from "@/resources/inspectionsCard";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { OutcomeDraft, OutcomeFormProps, PublicInspection } from "@/types/inspection";
import { fromZonedInput, toZonedInput } from "@/utils/format";
import { ButtonVariant, HttpMethod, IconName, InspectionStatus, InterestLevel, OutcomeField } from "@/utils/enum";

const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// The violet mark beside each field Estapath AI filled in.
const AiTag = () => (
  <p className="inline-flex items-center gap-1.5 text-c14 font-inter-600 text-c5b21b6">
    <Icon name={IconName.Sparkle} className="size-4" />
    {inspectionsContent.filledByAi}
  </p>
);

// "How did it go?" when an inspection is marked completed. 5d (13 §8): the
// rep's own note comes first, with Fill in with AI; the fields below are the
// same as before and always work by hand. The AI only fills them in: the rep
// checks them and saves with the existing route, which records which draft
// the outcome came from.
export default function OutcomeForm({ inspection, planned, hasCame, onSaved, onClose }: OutcomeFormProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const save = useHttp();
  const fill = useHttp();
  const [formError, setFormError] = useState<string | null>(null);
  const [fillError, setFillError] = useState<string | null>(null);

  const [repNote, setRepNote] = useState("");
  const [interestLevel, setInterestLevel] = useState("");
  const [objections, setObjections] = useState("");
  const [notes, setNotes] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [nextActionAt, setNextActionAt] = useState("");
  const [draft, setDraft] = useState<OutcomeDraft | null>(null);
  const [unitIds, setUnitIds] = useState<string[]>([]);
  // The fields the last draft filled in, marked until the rep saves.
  const [filled, setFilled] = useState<OutcomeField[]>([]);

  const fillIn = () => {
    setFillError(null);
    if (!repNote.trim()) {
      setFillError(inspectionsContent.noteFirst);
      return;
    }
    fill.sendHttpRequest({
      requestConfig: { url: outcomeDraftApi(inspection.id), method: HttpMethod.Post, body: { note: repNote } },
      successRes: (res) => {
        const next = res.data.data.draft as OutcomeDraft;
        const proposal = next.proposal;
        setDraft(next);
        setInterestLevel(proposal.interestLevel ?? "");
        setObjections(proposal.objections.join("\n"));
        setNotes(proposal.notes ?? "");
        setNextAction(proposal.nextAction ?? "");
        setNextActionAt(proposal.nextActionAt ? toZonedInput(proposal.nextActionAt, timezone) : "");
        setUnitIds(proposal.units.map((unit) => unit.id));
        setFilled(
          [
            proposal.interestLevel && OutcomeField.InterestLevel,
            proposal.objections.length > 0 && OutcomeField.Objections,
            proposal.notes && OutcomeField.Notes,
            proposal.nextAction && OutcomeField.NextAction,
            proposal.nextActionAt && OutcomeField.NextActionAt,
          ].filter((field): field is OutcomeField => Boolean(field))
        );
      },
      // The AI's own words (over its limit, unavailable, an unusable
      // answer), and the manual path beside them.
      errorRes: (response) => {
        const said = response.data?.description;
        setFillError(said ? `${said} ${inspectionsContent.stillByHand}` : inspectionsContent.stillByHand);
        return false;
      },
    });
  };

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const followUp = nextAction.trim();
    const followUpAt = nextActionAt ? fromZonedInput(nextActionAt, timezone) : null;
    // A follow-up becomes the buyer's next action, which needs its date.
    if (followUp && !followUpAt) {
      setFormError(inspectionsContent.followUpNeedsDate);
      return;
    }
    save.sendHttpRequest({
      requestConfig: {
        url: `${inspectionApi(inspection.id)}/${hasCame ? "outcome" : "status"}`,
        method: HttpMethod.Patch,
        body: {
          ...(!hasCame && { status: InspectionStatus.Completed }),
          outcome: {
            ...(interestLevel && { interestLevel }),
            objections: lines(objections),
            notes,
            unitIdsOfInterest: unitIds,
            ...(followUp && followUpAt && { nextAction: followUp, nextActionAt: followUpAt }),
            repNote,
          },
          ...(draft && { outcomeSuggestionId: draft.suggestionId }),
        },
      },
      successRes: (res) => onSaved(res.data.data.inspection as PublicInspection, res.data.data.buyer as PublicBuyer),
      // A draft that expired or was replaced: the form is kept as it is and
      // the next Save sends it without the draft.
      errorRes: (response) => {
        if (response.status === 409 && draft) setDraft(null);
      },
    });
  };

  const proposedUnits = draft?.proposal.units ?? [];

  return (
    <form onSubmit={submit} aria-label={inspectionCardContent.outcomeTitle} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
      <p className="text-c16 font-inter-700 text-c0f172a">{inspectionCardContent.outcomeTitle}</p>

      <div className="flex flex-col gap-3 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-3">
        <TextArea
          label={inspectionsContent.yourNote}
          placeholder={placeholders.repNote}
          hint={inspectionsContent.yourNoteHint}
          name="repNote"
          rows={3}
          maxLength={OUTCOME_LIMITS.repNote}
          value={repNote}
          onChange={(event) => setRepNote(event.target.value)}
        />
        <p className="text-c14 text-c334155">{inspectionsContent.fillHint}</p>
        <Button
          type="button"
          variant={ButtonVariant.Secondary}
          isLoading={fill.isLoading}
          onClick={fillIn}
          className="border-c5b21b6/40 text-c5b21b6 sm:self-start"
        >
          <Icon name={IconName.Sparkle} className="size-5" />
          {inspectionsContent.fillWithAi}
        </Button>
        <FormError message={fillError} />
        {draft && (
          <div role="status" className="flex flex-col gap-1 text-c14 text-c334155">
            <p className="font-inter-600 text-c5b21b6">{inspectionsContent.filled}</p>
            {draft.dropped.map((field) => (
              <p key={field}>{DROPPED_LINES[field]}</p>
            ))}
            {draft.unitsNotFound.length > 0 && <p className="wrap-break-word">{inspectionsContent.unitsNotFound(draft.unitsNotFound.join(", "))}</p>}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {filled.includes(OutcomeField.InterestLevel) && <AiTag />}
        <Select
          label={inspectionsContent.interest}
          name="interestLevel"
          value={interestLevel}
          onChange={(event) => setInterestLevel(event.target.value)}
          options={[{ value: "", label: inspectionsContent.chooseInterest }, ...Object.values(InterestLevel).map((value) => ({ value, label: INTEREST_LABELS[value] }))]}
        />
      </div>
      <div className="flex flex-col gap-2">
        {filled.includes(OutcomeField.Objections) && <AiTag />}
        <TextArea
          label={inspectionsContent.objections}
          placeholder={placeholders.objections}
          hint={inspectionsContent.objectionsHint}
          name="objections"
          rows={2}
          value={objections}
          onChange={(event) => setObjections(event.target.value)}
        />
      </div>
      {proposedUnits.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-c14 font-inter-500 text-c0f172a">{inspectionsContent.unitsLiked}</legend>
          <AiTag />
          {proposedUnits.map((unit) => (
            <label key={unit.id} className="flex min-h-12 items-center gap-3 text-c16 text-c0f172a">
              <input
                type="checkbox"
                className="size-5 accent-c1a5c48"
                checked={unitIds.includes(unit.id)}
                onChange={(event) => setUnitIds((ids) => (event.target.checked ? [...ids, unit.id] : ids.filter((id) => id !== unit.id)))}
              />
              {unit.label}
            </label>
          ))}
        </fieldset>
      )}
      <div className="flex flex-col gap-2">
        {filled.includes(OutcomeField.Notes) && <AiTag />}
        <TextArea
          label={inspectionsContent.notes}
          placeholder={placeholders.inspectionNotes}
          name="notes"
          rows={3}
          maxLength={OUTCOME_LIMITS.notes}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
      {planned && <p className="text-c14 text-c334155">{planned}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          {filled.includes(OutcomeField.NextAction) && <AiTag />}
          <Input
            label={inspectionsContent.followUp}
            placeholder={placeholders.followUp}
            hint={inspectionsContent.followUpHint}
            name="nextAction"
            maxLength={OUTCOME_LIMITS.nextAction}
            autoComplete="off"
            value={nextAction}
            onChange={(event) => setNextAction(event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-2">
          {filled.includes(OutcomeField.NextActionAt) && <AiTag />}
          <Input label={inspectionsContent.followUpAt} name="nextActionAt" type="datetime-local" value={nextActionAt} onChange={(event) => setNextActionAt(event.target.value)} />
        </div>
      </div>
      <FormError message={formError ?? save.error} />
      <div className="flex gap-3">
        <Button type="submit" isLoading={save.isLoading}>
          {inspectionsContent.saveOutcome}
        </Button>
        <Button type="button" variant={ButtonVariant.Secondary} onClick={onClose}>
          {inspectionCardContent.cancel}
        </Button>
      </div>
    </form>
  );
}
