"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import CampaignLinks from "@/components/campaigns/CampaignLinks";
import CampaignStatusBadge from "@/components/campaigns/CampaignStatusBadge";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useCampaign } from "@/hooks/useCampaign";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { campaignApi, campaignEditPage } from "@/constants/campaign";
import { estateApi } from "@/constants/estate";
import { CAPTURE_LABELS, DESTINATION_LABELS, PLATFORM_LABELS, campaignsContent } from "@/resources/campaigns";
import { RootState } from "@/store/redux";
import { PublicCampaign } from "@/types/campaign";
import { PublicEstate } from "@/types/estate";
import { formatPhone } from "@/utils/phone";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, CampaignStatus, DestinationChannel, HttpMethod, LoadingShape } from "@/utils/enum";

const destinationLine = (campaign: PublicCampaign) => {
  const where = DESTINATION_LABELS[campaign.destinationChannel];
  switch (campaign.destinationChannel) {
    case DestinationChannel.WhatsApp:
      return `${where} · ${formatPhone(campaign.destinationPhoneE164)}`;
    case DestinationChannel.ExternalLink:
      return `${where} · ${campaign.destinationUrl}`;
    default:
      return `${where} · ${campaign.destinationPageId}`;
  }
};

// /campaigns/[id] (Owner/Admin): the code and where it sends buyers, its
// results, pause/resume/end, and its links and QR codes.
export default function CampaignDetail() {
  const router = useRouter();
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const { campaign, setCampaign, error, refresh } = useCampaign();
  const action = useHttp();
  const { sendHttpRequest: sendEstateRequest } = useHttp();
  const [estateName, setEstateName] = useState<string | null>(null);

  const estateId = campaign?.estateId;
  useEffect(() => {
    if (!estateId) return;
    sendEstateRequest({
      requestConfig: { url: estateApi(estateId), method: HttpMethod.Get },
      successRes: (res) => setEstateName((res.data.data.estate as PublicEstate).name),
    });
  }, [sendEstateRequest, estateId]);

  if (!campaign) return error ? <FormError message={error} /> : <LoadingState message={campaignsContent.loadingCampaign} shape={LoadingShape.Detail} />;

  const setStatus = (status: CampaignStatus) => {
    if (status === CampaignStatus.Ended && !window.confirm(campaignsContent.confirmEnd)) return;
    action.sendHttpRequest({
      requestConfig: { url: `${campaignApi(campaign.id)}/status`, method: HttpMethod.Patch, body: { status } },
      successRes: (res) => setCampaign(res.data.data.campaign as PublicCampaign),
    });
  };

  const remove = () => {
    if (!window.confirm(campaignsContent.confirmRemove(campaign.name))) return;
    action.sendHttpRequest({
      requestConfig: { url: campaignApi(campaign.id), method: HttpMethod.Delete },
      successRes: () => router.push(ROUTES.CAMPAIGNS),
    });
  };

  const active = campaign.status === CampaignStatus.Active;
  const { stats } = campaign;
  const rows: [string, string | undefined][] = [
    [campaignsContent.platform, PLATFORM_LABELS[campaign.platform]],
    [campaignsContent.sendsTo, destinationLine(campaign)],
    [campaignsContent.firstMessage, campaign.whatsappMessage],
    [campaignsContent.capture, CAPTURE_LABELS[campaign.leadCaptureMethod]],
    [campaignsContent.estateLabel, estateName ?? undefined],
    [campaignsContent.period, [campaign.startDate, campaign.endDate].filter(Boolean).join(" to ") || undefined],
    [campaignsContent.spend, campaign.adSpendMinor !== undefined ? formatMoney(campaign.adSpendMinor, campaign.currency, locale) : undefined],
    [campaignsContent.results, [campaignsContent.links(stats.links), campaignsContent.clicks(stats.clicks), campaignsContent.buyers(stats.buyers)].join(" · ")],
  ];

  return (
    <>
      <Link href={ROUTES.CAMPAIGNS} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {campaignsContent.back}
      </Link>
      <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-c24 font-inter-700 tracking-tight wrap-break-word text-c0f172a">{campaign.name}</h1>
            <CampaignStatusBadge status={campaign.status} />
          </div>
          <p className="mt-1 text-c16 font-inter-600 tabular-nums text-c334155">{campaign.refCode}</p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <ButtonLink href={campaignEditPage(campaign.id)} variant={ButtonVariant.Secondary}>
            {campaignsContent.edit}
          </ButtonLink>
          {campaign.status !== CampaignStatus.Ended && (
            <Button variant={ButtonVariant.Secondary} isLoading={action.isLoading} onClick={() => setStatus(active ? CampaignStatus.Paused : CampaignStatus.Active)}>
              {active ? campaignsContent.pause : campaignsContent.resume}
            </Button>
          )}
        </div>
      </header>
      <div className="flex flex-col gap-4">
        <FormError message={action.error} />
        {!active && (
          <p role="note" className="rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">
            {campaignsContent.inactiveNote}
          </p>
        )}
        <BuyerCard id="campaign-summary" title={campaignsContent.summaryTitle}>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
            {rows
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-c14 font-inter-500 text-c5b6b80">{label}</dt>
                  <dd className="mb-2 wrap-break-word text-c16 tabular-nums text-c0f172a sm:mb-0">{value}</dd>
                </div>
              ))}
          </dl>
        </BuyerCard>
        <CampaignLinks campaign={campaign} onChange={refresh} />
        <div className="flex flex-wrap gap-2">
          {campaign.status !== CampaignStatus.Ended && (
            <Button variant={ButtonVariant.Secondary} isLoading={action.isLoading} onClick={() => setStatus(CampaignStatus.Ended)}>
              {campaignsContent.end}
            </Button>
          )}
          <Button variant={ButtonVariant.Danger} isLoading={action.isLoading} onClick={remove}>
            {campaignsContent.remove}
          </Button>
        </div>
      </div>
    </>
  );
}
