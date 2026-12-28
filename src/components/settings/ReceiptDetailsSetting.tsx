"use client";

import { ChangeEvent, SubmitEvent, useId, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import CompanyLogo from "@/components/settings/CompanyLogo";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { PAYMENT_API, RECEIPT_ACCEPT, RECEIPT_MAX_BYTES } from "@/constants/payment";
import { placeholders } from "@/resources/placeholders";
import { organizationContent } from "@/resources/settings";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { PublicOrganization } from "@/types/user";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { formatPhone } from "@/utils/phone";

// The logo, address and registration number on receipts and statements
// (17 §A4), all optional, with how the top of a receipt will look.
export default function ReceiptDetailsSetting() {
  const dispatch = useDispatch<AppDispatch>();
  const organization = useSelector((state: RootState) => state.auth.organization)!;
  const details = useHttp();
  const logo = useHttp();
  const snackbar = useSnackbar();
  const inputId = useId();
  const [address, setAddress] = useState(organization.address ?? "");
  const [registrationNumber, setRegistrationNumber] = useState(organization.registrationNumber ?? "");
  const [tooBig, setTooBig] = useState(false);

  const saved = (message: string) => (res: { data: { data: { organization: unknown } } }) => {
    dispatch(authActions.setOrganization(res.data.data.organization as PublicOrganization));
    snackbar.show({ message });
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    details.sendHttpRequest({
      requestConfig: { url: PAYMENT_API.SETTINGS, method: HttpMethod.Patch, body: { address, registrationNumber } },
      successRes: saved(organizationContent.receiptSaved),
    });
  };
  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setTooBig(file.size > RECEIPT_MAX_BYTES);
    if (file.size > RECEIPT_MAX_BYTES) return;
    logo.sendHttpRequest({
      requestConfig: { url: PAYMENT_API.LOGO, method: HttpMethod.Post, body: file, headers: { "Content-Type": file.type || "application/octet-stream" } },
      successRes: saved(organizationContent.logoSaved),
    });
  };
  const takeOff = () => {
    setTooBig(false);
    logo.sendHttpRequest({ requestConfig: { url: PAYMENT_API.LOGO, method: HttpMethod.Delete }, successRes: saved(organizationContent.logoTakenOff) });
  };
  const lines = [address.trim(), organization.salesPhoneE164 && formatPhone(organization.salesPhoneE164), registrationNumber.trim()].filter(Boolean);

  return (
    <section aria-labelledby={`${inputId}-title`} className="mt-6 flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <div>
        <h2 id={`${inputId}-title`} className="text-c18 font-inter-700 text-c0f172a">
          {organizationContent.receiptTitle}
        </h2>
        <p className="mt-1 text-c14 text-c5b6b80">{organizationContent.receiptDescription}</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-c14 font-inter-500 text-c0f172a">
          {organizationContent.logo}
        </label>
        <input
          id={inputId}
          type="file"
          accept={RECEIPT_ACCEPT}
          onChange={choose}
          disabled={logo.isLoading}
          aria-describedby={`${inputId}-hint`}
          className="block min-h-12 w-full text-c14 text-c334155 file:mr-3 file:h-12 file:rounded-c12 file:border file:border-ce2e8f0 file:bg-cffffff file:px-4 file:font-inter-600 file:text-c0f172a"
        />
        <p id={`${inputId}-hint`} className="text-c14 text-c5b6b80" {...(logo.isLoading && { role: "status" })}>
          {logo.isLoading ? organizationContent.logoSaving : organizationContent.logoHint}
        </p>
        <FormError message={tooBig ? organizationContent.logoTooBig : logo.error} />
        {organization.logoId && (
          <Button variant={ButtonVariant.Secondary} className="sm:self-start" disabled={logo.isLoading} onClick={takeOff}>
            {organizationContent.logoTakeOff}
          </Button>
        )}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <FormError message={details.error} />
        <Input label={organizationContent.address} placeholder={placeholders.companyAddress} name="address" autoComplete="street-address" maxLength={200} value={address} onChange={(event) => setAddress(event.target.value)} />
        <Input label={organizationContent.registrationNumber} placeholder={placeholders.registrationNumber} name="registrationNumber" maxLength={40} value={registrationNumber} onChange={(event) => setRegistrationNumber(event.target.value)} />
        <Button type="submit" isLoading={details.isLoading} className="sm:self-start">
          {organizationContent.receiptSave}
        </Button>
      </form>
      <div role="group" aria-label={organizationContent.previewTitle} className="flex flex-col gap-2">
        <p className="text-c14 font-inter-600 text-c334155">{organizationContent.previewTitle}</p>
        <div className="flex flex-col gap-1 break-words rounded-c12 border border-ce2e8f0 p-4">
          {organization.logoId && <CompanyLogo id={organization.logoId} alt={organizationContent.logoAlt(organization.name)} />}
          <p className={organization.logoId ? "text-c18 font-inter-700 text-c0f172a" : "text-c24 font-inter-700 text-c0f172a"}>{organization.name}</p>
          {lines.map((line, index) => (
            <p key={index} className="text-c14 text-c5b6b80">
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
