"use client";

import { useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useRefCodeDetect } from "@/hooks/useRefCodeDetect";
import { buyerApi } from "@/constants/buyer";
import { buyersContent } from "@/resources/buyers";
import { BuyerCampaignCardProps, PublicBuyer } from "@/types/buyer";
import { ButtonVariant, CapturedVia, HttpMethod } from "@/utils/enum";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";

// The buyer's campaign, and a box to paste a message they sent: a
// reference code in it ("[ref TK-07]") offers to link that campaign.
// The message itself isn't kept.
export default function BuyerCampaignCard({ buyer, campaignName, onChange }: BuyerCampaignCardProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [pasted, setPasted] = useState("");
  const detection = useRefCodeDetect(pasted);

  const link = (campaignId: string) =>
    sendHttpRequest({
      requestConfig: { url: `${buyerApi(buyer.id)}/campaign`, method: HttpMethod.Patch, body: { campaignId, capturedVia: CapturedVia.RefCodeInMessage } },
      successRes: (res) => {
        setPasted("");
        onChange(res.data.data.buyer as PublicBuyer);
      },
    });

  const others = (detection.matches ?? []).filter((match) => match.campaign.id !== buyer.campaignId);

  return (
    <BuyerCard id="buyer-campaign" title={buyersContent.campaignCardTitle}>
      <p className="text-c16 text-c0f172a">{buyer.campaignId ? (campaignName ?? "…") : buyersContent.noCampaignYet}</p>
      <FormError message={error} />
      <TextArea
        label={buyersContent.pasteToFind} placeholder={buyerPlaceholders.pastedMessage}
        hint={buyersContent.pasteToFindHint}
        rows={2}
        maxLength={4096}
        value={pasted}
        onChange={(event) => setPasted(event.target.value)}
      />
      {detection.matches && others.length === 0 && pasted.trim() && <p className="text-c14 text-c5b6b80">{buyersContent.noCodeFound}</p>}
      {others.length > 0 && (
        <ul className="flex flex-col gap-2">
          {others.map((match) => (
            <li key={match.campaign.id} className="flex flex-col gap-2 rounded-c12 bg-cf8fafc p-3 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-c14 font-inter-500 text-c0f172a">{buyersContent.foundCode(match.code, match.campaign.name)}</span>
              <Button variant={ButtonVariant.Secondary} isLoading={isLoading} onClick={() => link(match.campaign.id)}>
                {buyersContent.linkCampaign(match.campaign.name)}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {buyer.campaignId && others.length > 0 && <p className="text-c14 text-c5b6b80">{buyersContent.alsoTouched}</p>}
    </BuyerCard>
  );
}
