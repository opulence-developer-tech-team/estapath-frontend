"use client";

import { SubmitEvent, useEffect, useRef, useState } from "react";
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
import { useRefCodeDetect } from "@/hooks/useRefCodeDetect";
import { ROUTES } from "@/constants/auth";
import { BUYER_API, buyerApi, buyerPage } from "@/constants/buyer";
import { ESTATE_API } from "@/constants/estate";
import { CAMPAIGN_API } from "@/constants/campaign";
import {
  CHANNEL_LABELS,
  INTEREST_TYPE_LABELS,
  LOCATION_LABELS,
  MANUAL_SOURCES,
  MANUAL_STAGES,
  SOURCE_LABELS,
  STAGE_LABELS,
  buyersContent,
} from "@/resources/buyers";
import { sharedContent } from "@/resources/shared";
import { RootState } from "@/store/redux";
import { BuyerFormProps, ExistingBuyer, PublicBuyer, SimilarBuyer } from "@/types/buyer";
import { PublicEstate } from "@/types/estate";
import { PublicCampaign } from "@/types/campaign";
import { ApiErrorBody } from "@/types/http";
import { formText } from "@/utils/auth";
import { fromMinorUnits, toMinorUnits } from "@/utils/money";
import { fromZonedInput } from "@/utils/format";
import { BuyerLocationType, BuyerStage, CampaignStatus, CapturedVia, EstateStatus, HttpMethod, MessageResponse, PreferredChannel, Role, UnitType } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";
import { usePhoneExample } from "@/hooks/usePhoneExample";

const CHECKBOX = "size-5 shrink-0 rounded border-c7c8ba1 accent-c1a5c48";

// Add a buyer, or edit one (when `buyer` is given). The name, number and
// source come first; everything else is under "More details". A number
// already used stops the save and shows whose it is; the same name only
// warns, with "Add anyway" (Q34: never merged).
export default function BuyerForm({ buyer }: BuyerFormProps) {
  const phoneExample = usePhoneExample();
  const router = useRouter();
  const user = useSelector((state: RootState) => state.auth.user);
  const organization = useSelector((state: RootState) => state.auth.organization);
  const isOwner = user?.role === Role.OwnerAdmin;
  const isNew = !buyer;
  const currency = organization?.currency ?? "NGN";
  const timezone = organization?.timezone ?? "UTC";
  const { sendHttpRequest, isLoading, error, setError } = useHttp();
  const { sendHttpRequest: sendEstatesRequest } = useHttp();
  const { sendHttpRequest: sendCampaignsRequest } = useHttp();
  const recheck = useHttp();
  const [campaigns, setCampaigns] = useState<PublicCampaign[]>([]);
  // The buyer's first message, pasted: its reference code picks the campaign
  // until the rep chooses one themselves.
  const [pasted, setPasted] = useState("");
  const [chosenCampaign, setChosenCampaign] = useState<string | null>(null);
  const detection = useRefCodeDetect(pasted);
  const detected = detection.matches?.[0]?.campaign;
  const campaignValue = chosenCampaign ?? detected?.id ?? "";
  const campaignOptions = detected && !campaigns.some((campaign) => campaign.id === detected.id) ? [detected, ...campaigns] : campaigns;
  const { options: team } = useTeamOptions(isNew && isOwner);
  const [assigneePick, setAssigneePick] = useState<{ campaign: string; value: string } | null>(null);
  const [estates, setEstates] = useState<PublicEstate[]>([]);
  const [locationType, setLocationType] = useState(buyer?.locationType ?? BuyerLocationType.InCountry);
  const [duplicate, setDuplicate] = useState<ExistingBuyer | null>(null);
  // No answer in time, and the buyer was found saved (A1).
  const [savedAlready, setSavedAlready] = useState<PublicBuyer | null>(null);
  const [similar, setSimilar] = useState<SimilarBuyer[] | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    sendEstatesRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates((res.data.data.estates as PublicEstate[]).filter((estate) => estate.status === EstateStatus.Active)),
    });
  }, [sendEstatesRequest]);

  // A new buyer may come from a campaign; only active ones are offered.
  useEffect(() => {
    if (!isNew) return;
    sendCampaignsRequest({
      requestConfig: { url: CAMPAIGN_API.CAMPAIGNS, method: HttpMethod.Get, params: { status: CampaignStatus.Active } },
      successRes: (res) => setCampaigns(res.data.data.campaigns as PublicCampaign[]),
    });
  }, [sendCampaignsRequest, isNew]);

  const amount = (form: FormData, name: string): number | undefined | null => {
    const text = formText(form, name);
    if (!text) return undefined;
    return toMinorUnits(text, currency);
  };

  const submit = (confirmSimilar: boolean) => {
    const formElement = formRef.current;
    if (!formElement) return;
    const form = new FormData(formElement);
    setDuplicate(null);
    setSavedAlready(null);
    setSimilar(null);

    const budgetMinMinor = amount(form, "budgetMin");
    const budgetMaxMinor = amount(form, "budgetMax");
    if (budgetMinMinor === null || budgetMaxMinor === null) {
      setError(buyersContent.badAmount);
      return;
    }
    const nextActionLocal = formText(form, "nextActionAt");
    const nextActionAt = nextActionLocal ? fromZonedInput(nextActionLocal, timezone) : undefined;

    const details = {
      name: formText(form, "name"),
      phone: formText(form, "phone"),
      source: formText(form, "source"),
      preferredChannel: formText(form, "preferredChannel"),
      locationType,
      ...(locationType === BuyerLocationType.Abroad && { countryCode: formText(form, "countryCode") }),
      city: formText(form, "city"),
      ...(budgetMinMinor !== undefined && { budgetMinMinor }),
      ...(budgetMaxMinor !== undefined && { budgetMaxMinor }),
      interests: {
        unitTypes: form.getAll("unitTypes").map(String),
        estateIds: form.getAll("estateIds").map(String),
        notes: formText(form, "interestNotes"),
      },
      notes: formText(form, "notes"),
    };
    const body = isNew
      ? {
          ...details,
          stage: formText(form, "stage"),
          nextAction: formText(form, "nextAction"),
          ...(nextActionAt && { nextActionAt }),
          ...(isOwner && formText(form, "assignedUserId") && { assignedUserId: formText(form, "assignedUserId") }),
          ...(campaignValue && {
            campaignId: campaignValue,
            campaignCapturedVia: detected?.id === campaignValue ? CapturedVia.RefCodeInMessage : CapturedVia.Manual,
          }),
          ...(confirmSimilar && { confirmSimilar: true }),
        }
      : details;

    sendHttpRequest({
      requestConfig: { url: isNew ? BUYER_API.BUYERS : buyerApi(buyer.id), method: isNew ? HttpMethod.Post : HttpMethod.Patch, body },
      successRes: (res) => router.push(buyerPage((res.data.data.buyer as PublicBuyer).id)),
      // No answer in time: the buyer may have been added. Look the phone up
      // and show the buyer if they are there (A1, 14 December 2026).
      onTimeout: () => {
        if (!isNew) return;
        recheck.sendHttpRequest({
          requestConfig: { url: BUYER_API.BUYERS, method: HttpMethod.Get, params: { search: details.phone, limit: 1 } },
          successRes: (res) => {
            const found = (res.data.data.buyers as PublicBuyer[])[0];
            if (found) setSavedAlready(found);
          },
        });
      },
      errorRes: (response) => {
        const data = (response.data as ApiErrorBody).data;
        if (response.data.message === MessageResponse.DuplicatePhone && data?.existingBuyer) {
          setDuplicate(data.existingBuyer as ExistingBuyer);
          return false;
        }
        if (response.data.message === MessageResponse.SimilarNames && data?.similarBuyers) {
          setSimilar(data.similarBuyers as SimilarBuyer[]);
          return false;
        }
      },
    });
  };

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(false);
  };

  // Q33: choosing a campaign with a rep (still on the team) puts that rep
  // in the assignee picker; a pick made by hand holds while the campaign
  // stays the same.
  const campaignRepId = campaignOptions.find((campaign) => campaign.id === campaignValue)?.assignedUserId;
  const campaignRep = team?.find((option) => option.value === campaignRepId);
  const handPicked = assigneePick && assigneePick.campaign === campaignValue ? assigneePick.value : undefined;
  const assignee = handPicked ?? campaignRep?.value ?? assigneePick?.value ?? user?.id ?? "";
  const assignOptions = [
    { value: user?.id ?? "", label: buyersContent.me },
    ...(team ?? []).filter((option) => option.value !== user?.id),
    { value: "", label: buyersContent.nobody },
  ];
  const sourceOptions = [{ value: "", label: buyersContent.chooseSource }, ...MANUAL_SOURCES.map((value) => ({ value, label: SOURCE_LABELS[value] }))];

  return (
    <>
      <Link
        href={buyer ? buyerPage(buyer.id) : ROUTES.BUYERS}
        className="mb-4 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
      >
        {buyer ? buyer.name : buyersContent.back}
      </Link>
      <PageHeader title={isNew ? buyersContent.newTitle : buyersContent.editTitle} description={isNew ? buyersContent.newDescription : undefined} />
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6"
        noValidate
      >
        <FormError message={error} />
        {savedAlready && (
          <div role="status" className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4 text-c14 text-c0f172a">
            <p className="font-inter-600">{buyersContent.savedAlready}</p>
            <Link href={buyerPage(savedAlready.id)} className="inline-flex min-h-11 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
              {buyersContent.duplicateOpen(savedAlready.name)}
            </Link>
          </div>
        )}
        {duplicate && (
          <div role="alert" className="flex flex-col gap-2 rounded-c12 border border-cfbe6e6 bg-cfdeceb p-4 text-c14 text-c0f172a">
            <p className="font-inter-600">{buyersContent.duplicateTitle}</p>
            {duplicate.canOpen && duplicate.name ? (
              <Link href={buyerPage(duplicate.id)} className="inline-flex min-h-11 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
                {buyersContent.duplicateOpen(duplicate.name)}
              </Link>
            ) : (
              <p>{buyersContent.duplicateOther(duplicate.assignedTo)}</p>
            )}
          </div>
        )}
        {similar && (
          <div role="alert" className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4 text-c14 text-c0f172a">
            <p className="font-inter-600">{buyersContent.similarTitle}</p>
            <p>{buyersContent.similarText}</p>
            <ul className="flex flex-col gap-1">
              {similar.map((other) => (
                <li key={other.id} className="flex items-center justify-between gap-3">
                  <span>
                    {other.name} <span className="tabular-nums text-c5b6b80">{other.phoneHint}</span>
                  </span>
                  {other.canOpen && (
                    <Link href={buyerPage(other.id)} className="inline-flex min-h-11 items-center font-inter-600 text-c1a5c48 underline underline-offset-4">
                      {buyersContent.similarOpen}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <Button type="button" className="sm:self-start" isLoading={isLoading} onClick={() => submit(true)}>
              {buyersContent.addAnyway}
            </Button>
          </div>
        )}
        <Input label={buyersContent.name} placeholder={placeholders.fullName} name="name" defaultValue={buyer?.name} required maxLength={120} autoComplete="off" />
        <Input
          label={buyersContent.phone} placeholder={placeholders.phone(phoneExample)}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          defaultValue={buyer?.phoneE164}
          hint={buyersContent.phoneHint}
          required
          maxLength={30}
        />
        {isNew && (
          <div className="flex flex-col gap-2">
            <TextArea
              label={buyersContent.pastedMessage} placeholder={buyerPlaceholders.pastedMessage}
              hint={buyersContent.pastedMessageHint}
              name="pastedMessage"
              rows={2}
              maxLength={4096}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
            />
            <p aria-live="polite" className="text-c14 font-inter-500 text-c1a5c48">
              {detected ? buyersContent.foundCode(detected.refCode, detected.name) : detection.checked && pasted.trim() && detection.matches ? buyersContent.noCodeFound : ""}
            </p>
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          <Select label={buyersContent.source} name="source" defaultValue={buyer?.source ?? ""} options={sourceOptions} />
          <Select
            label={buyersContent.preferredChannel}
            name="preferredChannel"
            defaultValue={buyer?.preferredChannel ?? PreferredChannel.WhatsApp}
            options={Object.values(PreferredChannel).map((value) => ({ value, label: CHANNEL_LABELS[value] }))}
          />
        </div>
        {isNew && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <Input label={buyersContent.nextAction} placeholder={buyerPlaceholders.nextAction} name="nextAction" maxLength={280} autoComplete="off" />
              <Input label={buyersContent.nextActionAt} name="nextActionAt" type="datetime-local" />
            </div>
            {isOwner && (
              <div className="flex flex-col gap-2">
                <Select
                  label={buyersContent.assignTo}
                  name="assignedUserId"
                  value={assignee}
                  onChange={(event) => setAssigneePick({ campaign: campaignValue, value: event.target.value })}
                  options={assignOptions}
                  aria-describedby={campaignRep && assignee === campaignRep.value ? "assignee-from-campaign" : undefined}
                />
                {campaignRep && assignee === campaignRep.value && (
                  <p id="assignee-from-campaign" className="text-c14 text-c5b6b80">
                    {buyersContent.assignFromCampaign(campaignRep.label)}
                  </p>
                )}
              </div>
            )}
          </>
        )}
        <details className="group rounded-c12 border border-cf1f5f9 open:pb-1" open={!isNew}>
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-c16 font-inter-600 text-c1a5c48">{sharedContent.moreDetails}</summary>
          <div className="flex flex-col gap-5 px-4 pb-4">
            {isNew && (
              <Select
                label={buyersContent.stage}
                name="stage"
                defaultValue={BuyerStage.Enquiry}
                options={MANUAL_STAGES.map((value) => ({ value, label: STAGE_LABELS[value] }))}
              />
            )}
            {isNew && campaignOptions.length > 0 && (
              <Select
                label={buyersContent.campaign}
                name="campaignId"
                value={campaignValue}
                onChange={(event) => setChosenCampaign(event.target.value)}
                options={[
                  { value: "", label: buyersContent.noCampaign },
                  ...campaignOptions.map((campaign) => ({ value: campaign.id, label: `${campaign.name} (${campaign.refCode})` })),
                ]}
              />
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              <Select
                label={buyersContent.locationType}
                name="locationType"
                value={locationType}
                onChange={(event) => setLocationType(event.target.value as BuyerLocationType)}
                options={Object.values(BuyerLocationType).map((value) => ({ value, label: LOCATION_LABELS[value] }))}
              />
              {locationType === BuyerLocationType.Abroad && (
                <Input
                  label={buyersContent.country} placeholder={placeholders.countryCode}
                  name="countryCode"
                  defaultValue={buyer?.locationType === BuyerLocationType.Abroad ? buyer.countryCode : ""}
                  hint={buyersContent.countryHint}
                  maxLength={2}
                  autoComplete="country"
                  className="uppercase placeholder:normal-case"
                />
              )}
            </div>
            <Input label={buyersContent.city} placeholder={placeholders.city} name="city" defaultValue={buyer?.city} maxLength={80} />
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                label={buyersContent.budgetMin} placeholder={placeholders.budgetMin}
                name="budgetMin"
                inputMode="decimal"
                autoComplete="off"
                hint={buyersContent.budgetHint}
                defaultValue={buyer?.budgetMinMinor !== undefined ? fromMinorUnits(buyer.budgetMinMinor, currency) : ""}
                className="tabular-nums"
              />
              <Input
                label={buyersContent.budgetMax} placeholder={placeholders.budgetMax}
                name="budgetMax"
                inputMode="decimal"
                autoComplete="off"
                hint={buyersContent.budgetHint}
                defaultValue={buyer?.budgetMaxMinor !== undefined ? fromMinorUnits(buyer.budgetMaxMinor, currency) : ""}
                className="tabular-nums"
              />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-c14 font-inter-500 text-c0f172a">{buyersContent.interestTypes}</legend>
              <div className="flex flex-wrap gap-x-5">
                {Object.values(UnitType).map((value) => (
                  <label key={value} className="flex min-h-11 items-center gap-2 text-c16 text-c0f172a">
                    <input type="checkbox" name="unitTypes" value={value} defaultChecked={buyer?.interests.unitTypes.includes(value)} className={CHECKBOX} />
                    {INTEREST_TYPE_LABELS[value]}
                  </label>
                ))}
              </div>
            </fieldset>
            {estates.length > 0 && (
              <fieldset className="flex flex-col gap-2">
                <legend className="mb-2 text-c14 font-inter-500 text-c0f172a">{buyersContent.interestEstates}</legend>
                <div className="flex flex-col">
                  {estates.map((estate) => (
                    <label key={estate.id} className="flex min-h-11 items-center gap-2 text-c16 text-c0f172a">
                      <input
                        type="checkbox"
                        name="estateIds"
                        value={estate.id}
                        defaultChecked={buyer?.interests.estateIds.includes(estate.id)}
                        className={CHECKBOX}
                      />
                      {estate.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <Input label={buyersContent.interestNotes} placeholder={placeholders.interest} name="interestNotes" defaultValue={buyer?.interests.notes} maxLength={500} />
            <TextArea label={buyersContent.notes} placeholder={placeholders.buyerNotes} name="notes" defaultValue={buyer?.notes} hint={buyersContent.notesHint} maxLength={2000} rows={3} />
          </div>
        </details>
        <Button type="submit" isLoading={isLoading} className="sm:self-start">
          {isNew ? buyersContent.create : sharedContent.save}
        </Button>
      </form>
    </>
  );
}
