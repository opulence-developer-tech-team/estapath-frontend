"use client";

import { useEffect, useState } from "react";
import CampaignRow from "@/components/campaigns/CampaignRow";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { CAMPAIGN_API } from "@/constants/campaign";
import { campaignsContent } from "@/resources/campaigns";
import { PublicCampaign } from "@/types/campaign";
import { HttpMethod, IconName } from "@/utils/enum";
import Fab from "@/components/shell/Fab";

// /campaigns (Owner/Admin): active first, each with its links, clicks and buyers.
export default function CampaignsPanel() {
  const { sendHttpRequest, error } = useHttp();
  const [campaigns, setCampaigns] = useState<PublicCampaign[] | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: CAMPAIGN_API.CAMPAIGNS, method: HttpMethod.Get },
      successRes: (res) => setCampaigns(res.data.data.campaigns as PublicCampaign[]),
    });
  }, [sendHttpRequest]);

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={campaignsContent.title} description={campaignsContent.description} />
        <ButtonLink href={ROUTES.CAMPAIGN_NEW} className="mb-6 hidden shrink-0 sm:inline-flex">
          {campaignsContent.add}
        </ButtonLink>
      </div>
      <FormError message={error} />
      {!campaigns && !error && <LoadingState message={campaignsContent.loading} />}
      {campaigns && campaigns.length === 0 && <EmptyState message={campaignsContent.empty} />}
      {campaigns && campaigns.length > 0 && (
        <div className="overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
          <ul aria-label={campaignsContent.listLabel} className="divide-y divide-cf1f5f9">
            {campaigns.map((campaign) => (
              <CampaignRow key={campaign.id} campaign={campaign} />
            ))}
          </ul>
        </div>
      )}
      {/* UI-M: Add campaign is the FAB on phones, the header button from 640 px. */}
      <Fab href={ROUTES.CAMPAIGN_NEW} label={campaignsContent.add} icon={IconName.Megaphone} />
    </>
  );
}
