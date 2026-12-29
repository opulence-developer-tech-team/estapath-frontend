"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import OutcomeForm from "@/components/inspections/LazyOutcomeForm";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FollowUpPicker from "@/components/today/FollowUpPicker";
import { useFollowUp } from "@/hooks/useFollowUp";
import { useHttp } from "@/hooks/useHttp";
import { buyerPage } from "@/constants/buyer";
import { inspectionApi } from "@/constants/inspection";
import { todayContent } from "@/resources/today";
import { RootState } from "@/store/redux";
import { OutcomeSheetProps } from "@/types/today";
import { formatShortDay, todayInZone } from "@/utils/format";
import { ButtonVariant, FollowUpChoice, HttpMethod, InspectionStatus, MessagePurpose, MessageResponse } from "@/utils/enum";

// "How did it go?" from the list. A no-show has tomorrow's follow-up chosen
// already, so it is the second tap (correction 3.3).
export default function OutcomeSheet({ row, data, onStale, onRecorded, onClose }: OutcomeSheetProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const noShow = data.afterNoShow ?? data.followUp;
  const followUp = useFollowUp(noShow);
  const [came, setCame] = useState(false);
  const id = row.inspectionId!;
  const { current } = noShow;

  const markNoShow = () => {
    const next = followUp.read();
    if (!next) return;
    sendHttpRequest({
      requestConfig: { url: `${inspectionApi(id)}/status`, method: HttpMethod.Patch, body: { status: InspectionStatus.NoShow, followUp: next } },
      successRes: () => onRecorded(todayContent.noShowSaved, MessagePurpose.AfterNoShow),
      errorRes: (response) => {
        if (response.data?.message === MessageResponse.FollowUpChanged) onStale();
      },
    });
  };

  // Marked as Came at a group day: only how it went is missing (17 §B4).
  if (came || row.hasCame) {
    const planned = noShow.chosen === FollowUpChoice.Keep && current?.nextActionAt ? todayContent.alreadyPlanned(formatShortDay(todayInZone(organization?.timezone ?? "UTC", new Date(current.nextActionAt)), organization?.locale), current.nextAction) : undefined;
    return <OutcomeForm inspection={{ id }} planned={planned} hasCame={row.hasCame} onSaved={() => onRecorded(todayContent.outcomeSaved, MessagePurpose.AfterInspection)} onClose={() => (row.hasCame ? onClose() : setCame(false))} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <Button onClick={() => setCame(true)}>{todayContent.came}</Button>
      <section aria-label={todayContent.didNotCome} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 p-4">
        <h3 className="text-c16 font-inter-700">{todayContent.didNotCome}</h3>
        <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={markNoShow}>
          {todayContent.noShow}
        </Button>
        <FormError message={error} />
        <FollowUpPicker state={followUp} />
      </section>
      <Link href={buyerPage(row.buyer.id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {todayContent.moveInspection}
      </Link>
    </div>
  );
}
