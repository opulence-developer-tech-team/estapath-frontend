"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import InspectionForm from "@/components/inspections/InspectionForm";
import InspectionStatusBadge from "@/components/inspections/InspectionStatusBadge";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { inspectionApi } from "@/constants/inspection";
import { INSPECTION_TYPE_LABELS, INTEREST_LABELS, inspectionsContent } from "@/resources/inspections";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { InspectionRowProps, PublicInspection } from "@/types/inspection";
import { formText } from "@/utils/auth";
import { formatInZone, fromZonedInput } from "@/utils/format";
import { ButtonVariant, HttpMethod, InspectionStatus, InterestLevel } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

enum Panel {
  Outcome = "outcome",
  Cancel = "cancel",
  Change = "change",
}

const actionLink = "inline-flex min-h-11 items-center px-1 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4 disabled:opacity-60";

// One inspection on the buyer's page: what, where, when and with whom, what
// came of it, and — while it's still to come — Completed, No-show, Cancel
// and Change.
export default function InspectionRow({ inspection, buyer, onChange }: InspectionRowProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [panel, setPanel] = useState<Panel | null>(null);
  const scheduled = inspection.status === InspectionStatus.Scheduled;
  const where = [inspection.estate.name, inspection.unit?.label].filter(Boolean).join(" · ");

  const saveStatus = (body: Record<string, unknown>) =>
    sendHttpRequest({
      requestConfig: { url: `${inspectionApi(inspection.id)}/status`, method: HttpMethod.Patch, body },
      successRes: (res) => {
        setPanel(null);
        onChange(res.data.data.inspection as PublicInspection, res.data.data.buyer as PublicBuyer);
      },
    });

  const saveOutcome = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const followUpAt = formText(form, "nextActionAt");
    const nextAction = formText(form, "nextAction");
    saveStatus({
      status: InspectionStatus.Completed,
      outcome: {
        ...(formText(form, "interestLevel") && { interestLevel: formText(form, "interestLevel") }),
        objections: formText(form, "objections")
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        notes: formText(form, "notes"),
        ...(nextAction && followUpAt && { nextAction, nextActionAt: fromZonedInput(followUpAt, timezone) }),
      },
    });
  };

  const saveCancel = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveStatus({ status: InspectionStatus.Cancelled, cancelReason: formText(new FormData(event.currentTarget), "cancelReason") });
  };

  const markNoShow = () => {
    if (window.confirm(inspectionsContent.confirmNoShow)) saveStatus({ status: InspectionStatus.NoShow });
  };

  const outcome = inspection.outcome;

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-c16 font-inter-700 text-c0f172a">
            {INSPECTION_TYPE_LABELS[inspection.type]} · <span className="tabular-nums">{formatInZone(inspection.scheduledAt, timezone, organization?.locale)}</span>
          </span>
          <span className="block wrap-break-word text-c14 text-c334155">{where}</span>
          {inspection.handledBy && <span className="block text-c14 text-c5b6b80">{inspectionsContent.handledByLine(inspection.handledBy.name)}</span>}
        </span>
        <InspectionStatusBadge status={inspection.status} />
      </span>
      {outcome && (
        <span className="flex flex-col gap-1 text-c14 text-c334155">
          {outcome.interestLevel && <span>{inspectionsContent.interestLine(INTEREST_LABELS[outcome.interestLevel])}</span>}
          {outcome.objections.length > 0 && <span className="wrap-break-word">{inspectionsContent.concernsLine(outcome.objections.join(", "))}</span>}
          {outcome.notes && <span className="whitespace-pre-line wrap-break-word">{outcome.notes}</span>}
        </span>
      )}
      {inspection.cancelReason && <span className="wrap-break-word text-c14 text-c334155">{inspectionsContent.cancelledBecause(inspection.cancelReason)}</span>}
      <FormError message={error} />
      {scheduled && !panel && (
        <span className="flex flex-wrap items-center gap-x-4">
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Outcome)}>
            {inspectionsContent.done}
          </button>
          <button type="button" className={actionLink} disabled={isLoading} onClick={markNoShow}>
            {inspectionsContent.noShow}
          </button>
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Change)}>
            {inspectionsContent.change}
          </button>
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Cancel)}>
            {inspectionsContent.cancelInspection}
          </button>
        </span>
      )}
      {panel === Panel.Outcome && (
        <form onSubmit={saveOutcome} aria-label={inspectionsContent.outcomeTitle} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
          <p className="text-c16 font-inter-700 text-c0f172a">{inspectionsContent.outcomeTitle}</p>
          <Select
            label={inspectionsContent.interest}
            name="interestLevel"
            defaultValue=""
            options={[{ value: "", label: inspectionsContent.chooseInterest }, ...Object.values(InterestLevel).map((value) => ({ value, label: INTEREST_LABELS[value] }))]}
          />
          <TextArea label={inspectionsContent.objections} placeholder={placeholders.objections} hint={inspectionsContent.objectionsHint} name="objections" rows={2} />
          <TextArea label={inspectionsContent.notes} placeholder={placeholders.inspectionNotes} name="notes" rows={3} maxLength={2000} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={inspectionsContent.followUp} placeholder={placeholders.followUp} hint={inspectionsContent.followUpHint} name="nextAction" maxLength={280} autoComplete="off" />
            <Input label={inspectionsContent.followUpAt} name="nextActionAt" type="datetime-local" />
          </div>
          <div className="flex gap-3">
            <Button type="submit" isLoading={isLoading}>
              {inspectionsContent.saveOutcome}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setPanel(null)}>
              {inspectionsContent.cancel}
            </Button>
          </div>
        </form>
      )}
      {panel === Panel.Cancel && (
        <form onSubmit={saveCancel} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
          <Input label={inspectionsContent.cancelReason} placeholder={placeholders.cancelReason} name="cancelReason" maxLength={300} autoComplete="off" required />
          <div className="flex gap-3">
            <Button type="submit" variant={ButtonVariant.Danger} isLoading={isLoading}>
              {inspectionsContent.confirmCancel}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setPanel(null)}>
              {inspectionsContent.cancel}
            </Button>
          </div>
        </form>
      )}
      {panel === Panel.Change && (
        <InspectionForm
          buyer={buyer}
          inspection={inspection}
          onDone={(next) => {
            setPanel(null);
            onChange(next);
          }}
          onCancel={() => setPanel(null)}
        />
      )}
    </li>
  );
}
