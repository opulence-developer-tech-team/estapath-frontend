"use client";

import CampaignForm from "@/components/campaigns/CampaignForm";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useCampaign } from "@/hooks/useCampaign";
import { campaignsContent } from "@/resources/campaigns";
import { LoadingShape } from "@/utils/enum";

// /campaigns/[id]/edit: the form, filled in once the campaign has loaded.
export default function CampaignEdit() {
  const { campaign, error } = useCampaign();
  if (!campaign) return error ? <FormError message={error} /> : <LoadingState message={campaignsContent.loadingCampaign} shape={LoadingShape.Form} />;
  return <CampaignForm campaign={campaign} />;
}
