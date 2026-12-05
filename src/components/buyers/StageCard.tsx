"use client";

import { SubmitEvent, useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import StageBadge from "@/components/buyers/StageBadge";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { LOST_REASON_LABELS, MANUAL_STAGES, SALE_STAGES, STAGE_LABELS, buyersContent } from "@/resources/buyers";
import { BuyerCardProps, PublicBuyer } from "@/types/buyer";
import { formText } from "@/utils/auth";
import { BuyerStage, HttpMethod, LostReason } from "@/utils/enum";

// The stage a rep most likely wants next: the following one, or Enquiry
// again for a lost buyer.
const nextStage = (stage: BuyerStage) => {
  const index = MANUAL_STAGES.indexOf(stage);
  if (index === -1) return BuyerStage.Enquiry;
  return MANUAL_STAGES[index + 1] ?? BuyerStage.Lost;
};

// The buyer's stage, and a move to any stage a person sets by hand (Q32);
// Lost asks why.
export default function StageCard({ buyer, onChange }: BuyerCardProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const locked = SALE_STAGES.includes(buyer.stage);
  const choices = [...MANUAL_STAGES, BuyerStage.Lost].filter((stage) => stage !== buyer.stage);
  const [target, setTarget] = useState<BuyerStage>(nextStage(buyer.stage));

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const lost = target === BuyerStage.Lost;
    sendHttpRequest({
      requestConfig: {
        url: `${buyerApi(buyer.id)}/stage`,
        method: HttpMethod.Patch,
        body: { stage: target, ...(lost && { lostReason: formText(form, "lostReason") || undefined, lostNote: formText(form, "lostNote") }) },
      },
      successRes: (res) => {
        const updated = res.data.data.buyer as PublicBuyer;
        onChange(updated);
        setTarget(nextStage(updated.stage));
      },
    });
  };

  return (
    <BuyerCard id="buyer-stage" title={buyersContent.stageTitle} aside={<StageBadge stage={buyer.stage} />}>
      {buyer.stage === BuyerStage.Lost && buyer.lostReason && (
        <p className="text-c14 text-c33413b">
          {LOST_REASON_LABELS[buyer.lostReason]}
          {buyer.lostNote && ` · ${buyer.lostNote}`}
        </p>
      )}
      {locked ? (
        <p className="text-c14 text-c55625c">{buyersContent.saleStageLocked}</p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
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
              <Input label={buyersContent.lostNote} name="lostNote" maxLength={500} autoComplete="off" />
            </>
          )}
          <Button type="submit" isLoading={isLoading} className="sm:self-start">
            {buyersContent.move}
          </Button>
          <p className="text-c14 text-c55625c">{buyersContent.saleStagesNote}</p>
        </form>
      )}
    </BuyerCard>
  );
}
