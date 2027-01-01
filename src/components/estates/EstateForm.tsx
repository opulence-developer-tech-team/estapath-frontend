"use client";

import { SubmitEvent } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import MoreFields from "@/components/shared/MoreFields";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { ROUTES } from "@/constants/auth";
import { ESTATE_API, estateApi, estatePage } from "@/constants/estate";
import { estatesContent } from "@/resources/estates";
import { sharedContent } from "@/resources/shared";
import { EstateFormProps, PublicEstate } from "@/types/estate";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { withSaved } from "@/utils/options";

// Add an estate, or edit one (when `estate` is given).
export default function EstateForm({ estate }: EstateFormProps) {
  const router = useRouter();
  const { market } = useMarket();
  const { sendHttpRequest, isLoading, error } = useHttp();
  const saved = estate?.location.region;
  const regions = [
    { value: "", label: estatesContent.chooseRegion },
    ...withSaved((market?.regions ?? []).map((region) => ({ value: region, label: region })), saved ? { value: saved, label: saved } : undefined),
  ];

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      name: formText(form, "name"),
      location: {
        region: formText(form, "region"),
        city: formText(form, "city"),
        area: formText(form, "area"),
        address: formText(form, "address"),
        mapUrl: formText(form, "mapUrl"),
      },
      description: formText(form, "description"),
    };
    sendHttpRequest({
      requestConfig: { url: estate ? estateApi(estate.id) : ESTATE_API.ESTATES, method: estate ? HttpMethod.Patch : HttpMethod.Post, body },
      successRes: (res) => router.push(estatePage((res.data.data.estate as PublicEstate).id)),
    });
  };

  return (
    <>
      <Link
        href={estate ? estatePage(estate.id) : ROUTES.ESTATES}
        className="mb-4 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
      >
        {estate ? estate.name : estatesContent.back}
      </Link>
      <PageHeader title={estate ? estatesContent.editTitle : estatesContent.newTitle} description={estate ? undefined : estatesContent.newDescription} />
      <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={error} />
        <Input label={estatesContent.name} placeholder={placeholders.estateName} name="name" defaultValue={estate?.name} required maxLength={120} autoComplete="off" />
        <div className="grid gap-5 sm:grid-cols-2">
          {/* Keyed so the saved region is selected once the list arrives. */}
          <Select key={market ? "ready" : "loading"} label={estatesContent.region} name="region" defaultValue={estate?.location.region ?? ""} options={regions} />
          <Input label={estatesContent.city} placeholder={placeholders.city} name="city" defaultValue={estate?.location.city} maxLength={80} />
        </div>
        {/* Open when one of them is filled in: an edit hides nothing that is saved. */}
        <MoreFields label={estatesContent.more} startOpen={Boolean(estate && (estate.location.area || estate.location.address || estate.location.mapUrl || estate.description))}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label={estatesContent.area} placeholder={placeholders.area} name="area" defaultValue={estate?.location.area} maxLength={120} />
            <Input label={estatesContent.address} placeholder={placeholders.address} name="address" defaultValue={estate?.location.address} maxLength={300} />
          </div>
          <Input
            label={estatesContent.mapUrl} placeholder={placeholders.mapUrl}
            name="mapUrl"
            type="url"
            inputMode="url"
            defaultValue={estate?.location.mapUrl}
            hint={estatesContent.mapUrlHint}
            maxLength={500}
          />
          <TextArea label={estatesContent.description} placeholder={placeholders.estateDescription} name="description" defaultValue={estate?.description} hint={estatesContent.descriptionHint} maxLength={4000} rows={4} />
        </MoreFields>
        <Button type="submit" isLoading={isLoading} className="sm:self-start">
          {estate ? sharedContent.save : estatesContent.create}
        </Button>
      </form>
    </>
  );
}
