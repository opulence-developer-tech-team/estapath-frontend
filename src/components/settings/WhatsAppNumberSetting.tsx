"use client";

import { SubmitEvent } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { PAYMENT_API } from "@/constants/payment";
import { organizationContent } from "@/resources/settings";
import { placeholders } from "@/resources/placeholders";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { PublicOrganization } from "@/types/user";
import { formText } from "@/utils/auth";
import { formatPhone } from "@/utils/format";
import { HttpMethod } from "@/utils/enum";

// The company's WhatsApp number (10 December): the estate pages' WhatsApp
// button, and the default number of WhatsApp campaigns. Empty removes it.
export default function WhatsAppNumberSetting() {
  const dispatch = useDispatch<AppDispatch>();
  const organization = useSelector((state: RootState) => state.auth.organization)!;
  const { isLoading, error, sendHttpRequest } = useHttp();
  const snackbar = useSnackbar();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const salesPhone = formText(new FormData(event.currentTarget), "salesPhone");
    sendHttpRequest({
      requestConfig: { url: PAYMENT_API.SETTINGS, method: HttpMethod.Patch, body: { salesPhone } },
      successRes: (res) => {
        dispatch(authActions.setOrganization(res.data.data.organization as PublicOrganization));
        snackbar.show({ message: organizationContent.whatsAppSaved });
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} aria-label={organizationContent.whatsAppTitle} className="mt-6 flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <div>
        <h2 className="text-c18 font-inter-700 text-c0f172a">{organizationContent.whatsAppTitle}</h2>
        <p className="mt-1 text-c14 text-c5b6b80">{organizationContent.whatsAppDescription}</p>
      </div>
      <FormError message={error} />
      <Input
        label={organizationContent.whatsAppNumber}
        placeholder={placeholders.phone(organization.phoneExample)}
        name="salesPhone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        defaultValue={organization.salesPhoneE164 ? formatPhone(organization.salesPhoneE164) : ""}
        hint={organizationContent.whatsAppHint}
        maxLength={30}
      />
      <Button type="submit" isLoading={isLoading} className="sm:self-start">
        {organizationContent.whatsAppSave}
      </Button>
    </form>
  );
}
