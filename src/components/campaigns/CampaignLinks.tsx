"use client";

import { SubmitEvent, useCallback, useEffect, useState } from "react";
import TrackedLinkRow from "@/components/campaigns/TrackedLinkRow";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import { useHttp } from "@/hooks/useHttp";
import { campaignLinksApi } from "@/constants/campaign";
import { campaignsContent } from "@/resources/campaigns";
import { sharedContent } from "@/resources/shared";
import { CampaignLinksProps, PublicTrackedLink } from "@/types/campaign";
import { formText } from "@/utils/auth";
import { HttpMethod, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

// The campaign's links: add one per place it appears, then copy the address
// or print the QR code.
export default function CampaignLinks({ campaign, onChange }: CampaignLinksProps) {
  const { sendHttpRequest: sendListRequest, error: listError } = useHttp();
  const add = useHttp();
  const [links, setLinks] = useState<PublicTrackedLink[] | null>(null);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(
    () =>
      sendListRequest({
        requestConfig: { url: campaignLinksApi(campaign.id), method: HttpMethod.Get },
        successRes: (res) => setLinks(res.data.data.links as PublicTrackedLink[]),
      }),
    [sendListRequest, campaign.id]
  );

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    add.sendHttpRequest({
      requestConfig: {
        url: campaignLinksApi(campaign.id),
        method: HttpMethod.Post,
        body: { label: formText(form, "label"), utm: { source: formText(form, "utmSource"), medium: formText(form, "utmMedium") } },
      },
      successRes: (res) => {
        setLinks((current) => [res.data.data.link as PublicTrackedLink, ...(current ?? [])]);
        setFormKey((current) => current + 1);
        onChange();
      },
    });
  };

  const replace = (next: PublicTrackedLink) => setLinks((current) => current?.map((link) => (link.id === next.id ? next : link)) ?? null);

  return (
    <BuyerCard id="campaign-links" title={campaignsContent.linksTitle}>
      <p className="text-c14 text-c5b6b80">{campaignsContent.linksDescription}</p>
      <form key={formKey} onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-c12 border border-cf1f5f9 bg-cf8fafc p-4" noValidate>
        <FormError message={add.error} />
        <Input label={campaignsContent.linkLabel} name="label" placeholder={placeholders.linkLabel} maxLength={80} autoComplete="off" required />
        <details className="group">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-c14 font-inter-600 text-c1a5c48">{sharedContent.moreDetails}</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Input label={campaignsContent.utmSource} placeholder={placeholders.utmSource} name="utmSource" maxLength={100} autoComplete="off" autoCapitalize="none" />
            <Input label={campaignsContent.utmMedium} placeholder={placeholders.utmMedium} name="utmMedium" maxLength={100} autoComplete="off" autoCapitalize="none" />
          </div>
        </details>
        <Button type="submit" isLoading={add.isLoading} className="sm:self-start">
          {campaignsContent.addLink}
        </Button>
      </form>
      <FormError message={listError} />
      {!links && !listError && <LoadingState message={campaignsContent.loadingCampaign} shape={LoadingShape.Card} />}
      {links && links.length === 0 && <EmptyState message={campaignsContent.linksEmpty} />}
      {links && links.length > 0 && (
        <ul aria-label={campaignsContent.linksLabel} className="-mx-4 divide-y divide-cf1f5f9 border-y border-cf1f5f9 sm:-mx-5">
          {links.map((link) => (
            <TrackedLinkRow key={link.id} campaign={campaign} link={link} onChange={replace} />
          ))}
        </ul>
      )}
    </BuyerCard>
  );
}
