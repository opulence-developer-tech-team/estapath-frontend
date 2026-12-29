"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import InspectionForm from "@/components/inspections/LazyInspectionForm";
import InspectionStatusBadge from "@/components/inspections/InspectionStatusBadge";
import OutcomeForm from "@/components/inspections/LazyOutcomeForm";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { groupDayPage } from "@/constants/groupDay";
import { inspectionApi } from "@/constants/inspection";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { InspectionRowProps, PublicInspection } from "@/types/inspection";
import { formText } from "@/utils/auth";
import { formatInZone } from "@/utils/format";
import { ButtonVariant, HttpMethod, InspectionStatus } from "@/utils/enum";
import { INSPECTION_TYPE_LABELS, INTEREST_LABELS, inspectionCardContent } from "@/resources/inspectionsCard";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";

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

  const saveCancel = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    saveStatus({ status: InspectionStatus.Cancelled, cancelReason: formText(new FormData(event.currentTarget), "cancelReason") });
  };

  const markNoShow = () => {
    if (window.confirm(inspectionCardContent.confirmNoShow)) saveStatus({ status: InspectionStatus.NoShow });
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
          {inspection.handledBy && <span className="block text-c14 text-c5b6b80">{inspectionCardContent.handledByLine(inspection.handledBy.name)}</span>}
        </span>
        <InspectionStatusBadge status={inspection.status} />
      </span>
      {inspection.day && (
        <Link href={groupDayPage(inspection.day.id)} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {inspectionCardContent.groupDay}
        </Link>
      )}
      {outcome && (
        <span className="flex flex-col gap-1 text-c14 text-c334155">
          {outcome.interestLevel && <span>{inspectionCardContent.interestLine(INTEREST_LABELS[outcome.interestLevel])}</span>}
          {outcome.objections.length > 0 && <span className="wrap-break-word">{inspectionCardContent.concernsLine(outcome.objections.join(", "))}</span>}
          {outcome.notes && <span className="whitespace-pre-line wrap-break-word">{outcome.notes}</span>}
          {outcome.repNote && (
            <span className="flex flex-col gap-0.5">
              <span className="font-inter-600 text-c0f172a">{inspectionCardContent.yourNoteLine}</span>
              <span className="whitespace-pre-line wrap-break-word">{outcome.repNote}</span>
            </span>
          )}
          {outcome.aiSuggestionId && <span className="text-c12 text-c5b21b6">{inspectionCardContent.filledWithAiLine}</span>}
        </span>
      )}
      {inspection.cancelReason && <span className="wrap-break-word text-c14 text-c334155">{inspectionCardContent.cancelledBecause(inspection.cancelReason)}</span>}
      <FormError message={error} />
      {scheduled && !panel && (
        <span className="flex flex-wrap items-center gap-x-4">
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Outcome)}>
            {inspectionCardContent.done}
          </button>
          <button type="button" className={actionLink} disabled={isLoading} onClick={markNoShow}>
            {inspectionCardContent.noShow}
          </button>
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Change)}>
            {inspectionCardContent.change}
          </button>
          <button type="button" className={actionLink} onClick={() => setPanel(Panel.Cancel)}>
            {inspectionCardContent.cancelInspection}
          </button>
        </span>
      )}
      {inspection.needsOutcome && !panel && (
        <Button variant={ButtonVariant.Secondary} className="self-start" onClick={() => setPanel(Panel.Outcome)}>
          {inspectionCardContent.outcomeTitle}
        </Button>
      )}
      {panel === Panel.Outcome && (
        <OutcomeForm
          inspection={inspection}
          hasCame={inspection.needsOutcome}
          onSaved={(next, nextBuyer) => {
            setPanel(null);
            onChange(next, nextBuyer);
          }}
          onClose={() => setPanel(null)}
        />
      )}
      {panel === Panel.Cancel && (
        <form onSubmit={saveCancel} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
          <Input label={inspectionCardContent.cancelReason} placeholder={buyerPlaceholders.cancelReason} name="cancelReason" maxLength={300} autoComplete="off" required />
          <div className="flex gap-3">
            <Button type="submit" variant={ButtonVariant.Danger} isLoading={isLoading}>
              {inspectionCardContent.confirmCancel}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setPanel(null)}>
              {inspectionCardContent.cancel}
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
