"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useTeamOptions } from "@/hooks/useTeamOptions";
import { ROUTES } from "@/constants/auth";
import { CAMPAIGN_API, CAMPAIGN_MESSAGE_MAX, campaignApi, campaignPage } from "@/constants/campaign";
import { ESTATE_API } from "@/constants/estate";
import { CAPTURE_LABELS, DESTINATION_LABELS, PLATFORM_LABELS, campaignsContent } from "@/resources/campaigns";
import { sharedContent } from "@/resources/shared";
import { RootState } from "@/store/redux";
import { CampaignFormProps, PublicCampaign } from "@/types/campaign";
import { PublicEstate } from "@/types/estate";
import { formText } from "@/utils/auth";
import { formatPhone } from "@/utils/phone";
import { fromMinorUnits, toMinorUnits } from "@/utils/money";
import { CampaignPlatform, DestinationChannel, EstateStatus, HttpMethod, LeadCaptureMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { usePhoneExample } from "@/hooks/usePhoneExample";

// Add a campaign, or edit one (when `campaign` is given). Only the fields
// the chosen destination needs are shown; the WhatsApp message is previewed
// with the reference code the buyer's message will carry.
export default function CampaignForm({ campaign }: CampaignFormProps) {
  const phoneExample = usePhoneExample();
  const router = useRouter();
  const organization = useSelector((state: RootState) => state.auth.organization);
  const currency = campaign?.currency ?? organization?.currency ?? "NGN";
  const isNew = !campaign;
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const { sendHttpRequest: sendEstatesRequest } = useHttp();
  const { options: team } = useTeamOptions(true);
  // null until the list arrives.
  const [estates, setEstates] = useState<PublicEstate[] | null>(null);
  const [channel, setChannel] = useState<DestinationChannel>(campaign?.destinationChannel ?? DestinationChannel.WhatsApp);
  const [message, setMessage] = useState(campaign?.prefilledMessage ?? "");
  const [refCode, setRefCode] = useState("");

  useEffect(() => {
    sendEstatesRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates(res.data.data.estates as PublicEstate[]),
    });
  }, [sendEstatesRequest]);

  // The pickers hold the saved estate and rep from the start, so a save made
  // before the lists arrive (slow 3G) keeps them; each picker mounts again
  // with its full list when it comes (P3-FIX, found by walkthrough step 31).
  const savedEstate = campaign?.estateId;
  const estateOptions = [
    { value: "", label: campaignsContent.noEstate },
    ...(estates ?? []).filter((estate) => estate.status === EstateStatus.Active || estate.id === savedEstate).map((estate) => ({ value: estate.id, label: estate.name })),
    ...(savedEstate && !estates ? [{ value: savedEstate, label: sharedContent.loading }] : []),
  ];
  const savedRep = campaign?.assignedUserId;
  const repOptions = [
    { value: "", label: campaignsContent.nobody },
    ...(team ?? (savedRep ? [{ value: savedRep, label: sharedContent.loading }] : [])),
  ];

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const spendText = formText(form, "adSpend");
    const adSpendMinor = spendText ? toMinorUnits(spendText, currency) : null;
    if (spendText && adSpendMinor === null) {
      setError(campaignsContent.adSpendError);
      return;
    }
    const body = {
      name: formText(form, "name"),
      platform: formText(form, "platform"),
      ...(isNew && { refCode: formText(form, "refCode") }),
      destinationChannel: channel,
      ...(channel === DestinationChannel.WhatsApp && { destinationPhone: formText(form, "destinationPhone"), prefilledMessage: formText(form, "prefilledMessage") }),
      ...((channel === DestinationChannel.Messenger || channel === DestinationChannel.Instagram) && { destinationPageId: formText(form, "destinationPageId") }),
      ...(channel === DestinationChannel.ExternalLink && { destinationUrl: formText(form, "destinationUrl") }),
      leadCaptureMethod: formText(form, "leadCaptureMethod"),
      estateId: formText(form, "estateId") || null,
      assignedUserId: formText(form, "assignedUserId") || null,
      adSpendMinor,
      startDate: formText(form, "startDate") || null,
      endDate: formText(form, "endDate") || null,
    };
    sendHttpRequest({
      requestConfig: { url: isNew ? CAMPAIGN_API.CAMPAIGNS : campaignApi(campaign.id), method: isNew ? HttpMethod.Post : HttpMethod.Patch, body },
      successRes: (res) => router.push(campaignPage((res.data.data.campaign as PublicCampaign).id)),
    });
  };

  const code = campaign?.refCode ?? (refCode.trim().toUpperCase() || "…");
  const preview = `${message.trim() || campaignsContent.defaultMessage} [ref ${code}]`;

  return (
    <>
      <Link
        href={campaign ? campaignPage(campaign.id) : ROUTES.CAMPAIGNS}
        className="mb-4 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
      >
        {campaign ? campaign.name : campaignsContent.back}
      </Link>
      <PageHeader title={isNew ? campaignsContent.newTitle : campaignsContent.editTitle} description={isNew ? campaignsContent.newDescription : undefined} />
      <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={error} />
        <Input
          label={campaignsContent.name}
          name="name"
          defaultValue={campaign?.name}
          placeholder={placeholders.campaignName}
          required
          maxLength={120}
          autoComplete="off"
        />
        <Select
          label={campaignsContent.platform}
          name="platform"
          defaultValue={campaign?.platform ?? ""}
          options={[{ value: "", label: campaignsContent.choose }, ...Object.values(CampaignPlatform).map((value) => ({ value, label: PLATFORM_LABELS[value] }))]}
        />
        {isNew ? (
          <Input
            label={campaignsContent.refCode} placeholder={placeholders.refCode}
            hint={campaignsContent.refCodeHint}
            name="refCode"
            value={refCode}
            onChange={(event) => setRefCode(event.target.value)}
            maxLength={12}
            autoCapitalize="characters"
            autoComplete="off"
            className="uppercase placeholder:normal-case"
          />
        ) : (
          <p className="text-c14 font-inter-500 text-c334155">{campaignsContent.refCodeFixed(campaign.refCode)}</p>
        )}
        <Select
          label={campaignsContent.destination}
          name="destinationChannel"
          value={channel}
          onChange={(event) => setChannel(event.target.value as DestinationChannel)}
          options={Object.values(DestinationChannel).map((value) => ({ value, label: DESTINATION_LABELS[value] }))}
        />
        {channel === DestinationChannel.WhatsApp && (
          <>
            <Input
              label={campaignsContent.whatsappNumber} placeholder={placeholders.phone(phoneExample)}
              hint={campaignsContent.whatsappNumberHint}
              name="destinationPhone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              defaultValue={campaign?.destinationPhoneE164 ? formatPhone(campaign.destinationPhoneE164) : ""}
            />
            <TextArea
              label={campaignsContent.message} placeholder={placeholders.campaignMessage}
              hint={campaignsContent.messageHint(CAMPAIGN_MESSAGE_MAX)}
              name="prefilledMessage"
              rows={2}
              maxLength={CAMPAIGN_MESSAGE_MAX}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
            <p className="rounded-c12 bg-cf8fafc px-4 py-3 text-c14 text-c334155">
              <span className="block font-inter-600 text-c0f172a">{campaignsContent.messagePreview}</span>
              <span className="wrap-break-word">{preview}</span>
            </p>
          </>
        )}
        {(channel === DestinationChannel.Messenger || channel === DestinationChannel.Instagram) && (
          <Input
            label={channel === DestinationChannel.Messenger ? campaignsContent.pageId : campaignsContent.instagramAccount} placeholder={channel === DestinationChannel.Messenger ? placeholders.facebookPage : placeholders.instagramAccount}
            hint={campaignsContent.pageIdHint}
            name="destinationPageId"
            defaultValue={campaign?.destinationPageId}
            maxLength={100}
            autoComplete="off"
            autoCapitalize="none"
          />
        )}
        {channel === DestinationChannel.ExternalLink && (
          <Input
            label={campaignsContent.destinationUrl} placeholder={placeholders.destinationUrl}
            hint={campaignsContent.destinationUrlHint}
            name="destinationUrl"
            type="url"
            inputMode="url"
            defaultValue={campaign?.destinationUrl}
            maxLength={500}
            autoComplete="off"
          />
        )}
        {channel === DestinationChannel.EstatePage && (
          <p className="rounded-c12 bg-cf8fafc px-4 py-3 text-c14 text-c334155">{campaignsContent.estatePageHint}</p>
        )}
        <Select
          label={campaignsContent.capture}
          name="leadCaptureMethod"
          defaultValue={campaign?.leadCaptureMethod ?? LeadCaptureMethod.TrackedLink}
          options={Object.values(LeadCaptureMethod).map((value) => ({ value, label: CAPTURE_LABELS[value] }))}
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            key={estates ? "estates" : "estates-loading"}
            label={campaignsContent.estate}
            name="estateId"
            defaultValue={campaign?.estateId ?? ""}
            options={estateOptions}
          />
          <Select
            key={team ? "team" : "team-loading"}
            label={campaignsContent.assignTo}
            name="assignedUserId"
            defaultValue={campaign?.assignedUserId ?? ""}
            options={repOptions}
          />
          <Input
            label={campaignsContent.adSpend(currency)} placeholder={placeholders.adSpend}
            hint={campaignsContent.adSpendHint}
            name="adSpend"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={campaign?.adSpendMinor !== undefined ? fromMinorUnits(campaign.adSpendMinor, currency) : ""}
            className="tabular-nums"
          />
          <span aria-hidden className="hidden sm:block" />
          <Input label={campaignsContent.startDate} name="startDate" type="date" defaultValue={campaign?.startDate} />
          <Input label={campaignsContent.endDate} name="endDate" type="date" defaultValue={campaign?.endDate} />
        </div>
        <Button type="submit" isLoading={isLoading} className="sm:self-start">
          {isNew ? campaignsContent.submitNew : campaignsContent.submitEdit}
        </Button>
      </form>
    </>
  );
}
