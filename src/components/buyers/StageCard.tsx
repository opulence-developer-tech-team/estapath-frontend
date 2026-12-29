"use client";

import { SubmitEvent, useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { buyerApi } from "@/constants/buyer";
import { LOST_REASON_LABELS, MANUAL_STAGES, SALE_STAGES, STAGE_LABELS, buyersContent } from "@/resources/buyers";
import { BuyerCardProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { BuyerStage, HttpMethod, LostReason } from "@/utils/enum";
import { sharedContent } from "@/resources/shared";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";

// The stage a rep most likely wants next: the following one, or Enquiry
// again for a lost buyer.
const nextStage = (stage: BuyerStage) => {
  const index = MANUAL_STAGES.indexOf(stage);
  if (index === -1) return BuyerStage.Enquiry;
  return MANUAL_STAGES[index + 1] ?? BuyerStage.Lost;
};

// The buyer's stage, and a move to any stage a person sets by hand (Q32);
// Lost asks why.
export default function StageCard({ buyer, onChange, onPreview }: BuyerCardProps) {
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const [refusal, setRefusal] = useState<string | null>(null);
  const locked = SALE_STAGES.includes(buyer.stage);
  const choices = [...MANUAL_STAGES, BuyerStage.Lost].filter((stage) => stage !== buyer.stage);
  const [target, setTarget] = useState<BuyerStage>(nextStage(buyer.stage));
  const snackbar = useSnackbar();

  // The server's answer replaces the buyer; "Move to" keeps whatever the
  // rep chose while it was saving.
  const moved = (updated: PublicBuyer) => {
    onChange(updated);
  };

  // UI-M Undo: moving the buyer back is a new stage move, with its own
  // timeline event and audit entry; nothing is deleted. Offered only when the
  // move back needs nothing new: a Lost buyer goes back to Lost with the
  // reason they had.
  const undoFor = (before: PublicBuyer) => {
    if (before.stage === BuyerStage.Lost && !before.lostReason) return undefined;
    const body = { stage: before.stage, ...(before.stage === BuyerStage.Lost && { lostReason: before.lostReason, lostNote: before.lostNote ?? "" }) };
    return {
      label: buyersContent.undo,
      onAction: () =>
        sendHttpRequest({
          requestConfig: { url: `${buyerApi(buyer.id)}/stage`, method: HttpMethod.Patch, body },
          successRes: (res) => {
            moved(res.data.data.buyer as PublicBuyer);
            setTarget(nextStage(before.stage));
            snackbar.show({ message: buyersContent.movedBack(STAGE_LABELS[before.stage]) });
          },
        }),
    };
  };

  // Part B: the new stage shows at once; the server's answer replaces it,
  // or the buyer goes back to their stage with the reason.
  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const lost = target === BuyerStage.Lost;
    const lostReason = formText(form, "lostReason") as LostReason | "";
    if (lost && !lostReason) {
      setError(buyersContent.lostNeedsReason);
      return;
    }
    const before = buyer;
    const lostNote = formText(form, "lostNote");
    setRefusal(null);
    // The next stage is suggested at once, with the new stage.
    setTarget(nextStage(target));
    onPreview?.({ ...buyer, stage: target, ...(lost ? { lostReason: lostReason as LostReason, lostNote } : { lostReason: undefined, lostNote: undefined }) });
    const outcome: { updated?: PublicBuyer; refusal?: string } = {};
    await sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/stage`, method: HttpMethod.Patch, body: { stage: target, ...(lost && { lostReason, lostNote }) } },
      successRes: (res) => {
        outcome.updated = res.data.data.buyer as PublicBuyer;
      },
      errorRes: (res) => {
        outcome.refusal = res.data?.description;
      },
    });
    if (outcome.updated) {
      moved(outcome.updated);
      snackbar.show({ message: buyersContent.movedTo(STAGE_LABELS[outcome.updated.stage]), action: undoFor(before) });
      return;
    }
    onPreview?.(before);
    setTarget(target);
    setRefusal(buyersContent.notMoved(STAGE_LABELS[before.stage], outcome.refusal ?? sharedContent.networkError));
  };

  return (
    <BuyerCard id="buyer-stage" title={buyersContent.stageTitle}>
      {buyer.stage === BuyerStage.Lost && buyer.lostReason && (
        <p className="text-c14 text-c334155">
          {LOST_REASON_LABELS[buyer.lostReason]}
          {buyer.lostNote && ` · ${buyer.lostNote}`}
        </p>
      )}
      {locked ? (
        <p className="text-c14 text-c334155">
          {STAGE_LABELS[buyer.stage]}. {buyersContent.saleStageLocked}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FormError message={refusal ?? error} />
          <Select
            label={buyersContent.moveTo}
            name="stage"
            value={target}
            onChange={(event) => setTarget(event.target.value as BuyerStage)}
            options={choices.map((value) => ({ value, label: STAGE_LABELS[value] }))}
          />
          {target === BuyerStage.Lost && (
            <>
              <Select
                label={buyersContent.lostReason}
                name="lostReason"
                defaultValue=""
                options={[{ value: "", label: buyersContent.chooseReason }, ...Object.values(LostReason).map((value) => ({ value, label: LOST_REASON_LABELS[value] }))]}
              />
              <Input label={buyersContent.lostNote} placeholder={buyerPlaceholders.lostNote} name="lostNote" maxLength={500} autoComplete="off" />
            </>
          )}
          {/* Purchased and beyond come only from a sale (Q32): Record a sale is
              the page's main action (UI-M: the FAB on phones, the header
              button from 640 px), so it isn't repeated here. */}
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button type="submit" isLoading={isLoading}>
              {buyersContent.move}
            </Button>
          </div>
        </form>
      )}
    </BuyerCard>
  );
}
