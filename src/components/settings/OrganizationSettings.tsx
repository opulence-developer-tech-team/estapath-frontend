"use client";

import { SubmitEvent, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FormNotice from "@/components/shared/FormNotice";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { organizationContent } from "@/resources/settings";
import { sharedContent } from "@/resources/shared";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { PublicOrganization } from "@/types/user";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

export default function OrganizationSettings() {
  const dispatch = useDispatch<AppDispatch>();
  const organization = useSelector((state: RootState) => state.auth.organization)!;
  const { isLoading, error, sendHttpRequest } = useHttp();
  const [notice, setNotice] = useState<string | null>(null);
  const timeZones = useMemo(() => Intl.supportedValuesOf("timeZone").map((zone) => ({ value: zone, label: zone })), []);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const form = new FormData(event.currentTarget);
    const body = {
      name: formText(form, "name"),
      timezone: formText(form, "timezone"),
      ...(!organization.currencyLocked && { currency: formText(form, "currency").toUpperCase() }),
    };

    sendHttpRequest({
      requestConfig: { url: TEAM_API.ORGANIZATION, method: HttpMethod.Patch, body },
      successRes: (res) => {
        dispatch(authActions.setOrganization(res.data.data.organization as PublicOrganization));
        setNotice(organizationContent.saved);
      },
    });
  };

  return (
    <>
      <PageHeader title={organizationContent.title} description={organizationContent.description} />
      <form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-4 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4" noValidate>
        <FormError message={error} />
        <FormNotice message={notice} />
        <Input label={organizationContent.name} name="name" defaultValue={organization.name} required />
        <Input label={organizationContent.country} value={organization.country} readOnly disabled />
        <Input
          label={organizationContent.currency}
          name="currency"
          defaultValue={organization.currency}
          maxLength={3}
          disabled={organization.currencyLocked}
          hint={organization.currencyLocked ? organizationContent.currencyLocked : organizationContent.currencyHint}
        />
        <Select label={organizationContent.timezone} name="timezone" defaultValue={organization.timezone} options={timeZones} />
        <Button type="submit" isLoading={isLoading} className="sm:self-start">
          {sharedContent.save}
        </Button>
      </form>
    </>
  );
}
