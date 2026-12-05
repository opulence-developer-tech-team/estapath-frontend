"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { campaignApi } from "@/constants/campaign";
import { PublicCampaign } from "@/types/campaign";
import { HttpMethod } from "@/utils/enum";

// The campaign named in the address (/campaigns/[id]/…), with a reload.
export const useCampaign = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [campaign, setCampaign] = useState<PublicCampaign | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: campaignApi(id), method: HttpMethod.Get },
        successRes: (res) => setCampaign(res.data.data.campaign as PublicCampaign),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { id, campaign, setCampaign, error, refresh };
};
