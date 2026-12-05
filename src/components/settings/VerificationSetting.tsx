"use client";

import { SubmitEvent, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FormNotice from "@/components/shared/FormNotice";
import { useHttp } from "@/hooks/useHttp";
import { PAYMENT_API } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch, RootState } from "@/store/redux";
import { PublicOrganization } from "@/types/user";
import { HttpMethod } from "@/utils/enum";

// Q22: whether whoever records a payment may also verify it (off by default).
export default function VerificationSetting() {
  const dispatch = useDispatch<AppDispatch>();
  const organization = useSelector((state: RootState) => state.auth.organization)!;
  const { isLoading, error, sendHttpRequest } = useHttp();
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const requireDifferentVerifier = new FormData(event.currentTarget).get("requireDifferentVerifier") === "on";
    sendHttpRequest({
      requestConfig: { url: PAYMENT_API.SETTINGS, method: HttpMethod.Patch, body: { requireDifferentVerifier } },
      successRes: (res) => {
        dispatch(authActions.setOrganization(res.data.data.organization as PublicOrganization));
        setNotice(paymentsContent.settingSaved);
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} aria-label={paymentsContent.settingTitle} className="mt-6 flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <div>
        <h2 className="text-c18 font-inter-700 text-c0f172a">{paymentsContent.settingTitle}</h2>
        <p className="mt-1 text-c14 text-c5b6b80">{paymentsContent.settingDescription}</p>
      </div>
      <FormError message={error} />
      <FormNotice message={notice} />
      <label className="flex min-h-11 items-start gap-3 text-c14 text-c0f172a">
        <input type="checkbox" name="requireDifferentVerifier" defaultChecked={organization.requireDifferentVerifier} className="mt-0.5 size-5 shrink-0 accent-c1a5c48" />
        <span>
          <span className="block font-inter-600">{paymentsContent.settingLabel}</span>
          <span className="block text-c5b6b80">{paymentsContent.settingHint}</span>
        </span>
      </label>
      <Button type="submit" isLoading={isLoading} className="sm:self-start">
        {paymentsContent.settingSave}
      </Button>
    </form>
  );
}
