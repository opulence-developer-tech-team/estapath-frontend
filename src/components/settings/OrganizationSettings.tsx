"use client";

import { SubmitEvent, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import { openedLater } from "@/components/shared/openedLater";
import Select from "@/components/shared/Select";
import VerificationSetting from "@/components/settings/VerificationSetting";
import WhatsAppNumberSetting from "@/components/settings/WhatsAppNumberSetting";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { organizationContent } from "@/resources/settings";
import { sharedContent } from "@/resources/shared";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { PublicOrganization } from "@/types/user";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { useSnackbar } from "@/components/shell/SnackbarProvider";

// Loaded after the rest, and last on the page so nothing moves when it comes.
const ReceiptDetailsSetting = openedLater(() => import("@/components/settings/ReceiptDetailsSetting"));

export default function OrganizationSettings() {
  const dispatch = useDispatch<AppDispatch>();
  const organization = useSelector((state: RootState) => state.auth.organization)!;
  const { isLoading, error, sendHttpRequest } = useHttp();
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();
  const timeZones = useMemo(() => Intl.supportedValuesOf("timeZone").map((zone) => ({ value: zone, label: zone })), []);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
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
        snackbar.show({ message: organizationContent.saved });
      },
    });
  };

  return (
    <>
      <PageHeader title={organizationContent.title} description={organizationContent.description} />
      <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <div>
          <h2 className="text-c18 font-inter-700 text-c0f172a">{organizationContent.detailsTitle}</h2>
          <p className="mt-1 text-c14 text-c5b6b80">{organizationContent.detailsDescription}</p>
        </div>
        <FormError message={error} />
        <Input label={organizationContent.name} placeholder={placeholders.companyName} name="name" defaultValue={organization.name} required />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={organizationContent.country} value={organization.country} readOnly disabled />
          <Input
            label={organizationContent.currency}
            placeholder={placeholders.currency(organization.currency)}
            name="currency"
            defaultValue={organization.currency}
            maxLength={3}
            disabled={organization.currencyLocked}
            hint={organization.currencyLocked ? organizationContent.currencyLocked : organizationContent.currencyHint}
          />
        </div>
        <Select label={organizationContent.timezone} name="timezone" defaultValue={organization.timezone} options={timeZones} />
        <Button type="submit" isLoading={isLoading} className="sm:self-start">
          {sharedContent.save}
        </Button>
      </form>
      <WhatsAppNumberSetting />
      <VerificationSetting />
      <ReceiptDetailsSetting />
    </>
  );
}
