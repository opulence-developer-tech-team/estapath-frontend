"use client";

import { SubmitEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { AUTH_API } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { useMarkets } from "@/hooks/useMarkets";
import { signUpContent } from "@/resources/auth";
import { googleContent } from "@/resources/googleSignIn";
import { placeholders } from "@/resources/placeholders";
import { sharedContent } from "@/resources/shared";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { GoogleCompanyFormProps } from "@/types/googleSignIn";
import { SignedInAccount } from "@/types/user";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";
import { firstPageFor } from "@/utils/navigation";
import { TIME_ZONE_OPTIONS } from "@/utils/timeZones";

// The rest of a sign-up with Google (doc 19 §D4, rows 1, 8 and 9). Only what
// Google didn't give is asked for.
export default function GoogleCompanyForm({ pending, onChanged }: GoogleCompanyFormProps) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();
  const { market, countryOptions, setCountry, error: marketsError } = useMarkets();
  const [changing, setChanging] = useState(false);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!market) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    sendHttpRequest({
      requestConfig: {
        url: AUTH_API.GOOGLE_FINISH,
        method: HttpMethod.Post,
        body: {
          organizationName: formText(form, "organizationName"),
          country: market.country,
          currency: changing ? formText(form, "currency").toUpperCase() : market.currency,
          timezone: changing ? formText(form, "timezone") : market.timezone,
          ...(pending.askFirstName && { firstName: formText(form, "firstName") }),
          ...(pending.askLastName && { lastName: formText(form, "lastName") }),
        },
      },
      successRes: (res) => {
        formElement.reset();
        const account = res.data.data as SignedInAccount;
        dispatch(authActions.setAccount(account));
        router.replace(firstPageFor(account));
      },
      errorRes: (res) => {
        if (res.status !== 409) return true;
        onChanged();
        return false;
      },
      // Sent again with the same key, it makes no second company.
      onTimeout: () => setError(sharedContent.maybeDone),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <FormError message={error ?? marketsError} />
      <div>
        <p className="text-c14 text-c5b6b80">{googleContent.signedInAs}</p>
        <p className="text-c16 font-inter-600 break-all text-c0f172a">{pending.email}</p>
      </div>
      {(pending.askFirstName || pending.askLastName) && (
        <div className="grid gap-5 sm:grid-cols-2">
          {pending.askFirstName && <Input label={signUpContent.firstName} placeholder={placeholders.firstName} name="firstName" autoComplete="given-name" required />}
          {pending.askLastName && <Input label={signUpContent.lastName} placeholder={placeholders.lastName} name="lastName" autoComplete="family-name" required />}
        </div>
      )}
      <Input label={signUpContent.organizationName} placeholder={placeholders.companyName} name="organizationName" autoComplete="organization" required />
      <Select label={signUpContent.country} name="country" value={market?.country ?? ""} onChange={(event) => setCountry(event.target.value)} options={countryOptions} />
      {changing ? (
        // Keyed by country so the market's own fill in when it changes.
        <div key={market?.country} className="grid gap-5 sm:grid-cols-2">
          <Input label={signUpContent.currency} placeholder={placeholders.currency(market?.currency)} name="currency" defaultValue={market?.currency} maxLength={3} hint={signUpContent.currencyHint} required />
          <Select label={signUpContent.timezone} name="timezone" defaultValue={market?.timezone} options={TIME_ZONE_OPTIONS} />
        </div>
      ) : (
        <div className="flex min-h-12 flex-wrap items-center gap-x-3">
          <p className="text-c14 text-c5b6b80">{market && googleContent.currencyAndZone(market.currency, market.timezone)}</p>
          {market && (
            <button type="button" aria-label={googleContent.changeLabel} onClick={() => setChanging(true)} className="inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
              {googleContent.change}
            </button>
          )}
        </div>
      )}
      <Button type="submit" isLoading={isLoading} disabled={!market}>
        {googleContent.create}
      </Button>
    </form>
  );
}
