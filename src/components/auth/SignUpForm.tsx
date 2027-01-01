"use client";

import { SubmitEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import GoogleButton from "@/components/auth/GoogleButton";
import OrLine from "@/components/auth/OrLine";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_RULES, ROUTES } from "@/constants/auth";
import { invalidEmailMessage, signUpContent } from "@/resources/auth";
import { PendingVerification, SignUpFormProps } from "@/types/auth";
import { PublicMarket } from "@/types/user";
import { formText, verifyEmailUrl } from "@/utils/auth";
import { GoogleOffer, HttpMethod } from "@/utils/enum";
import { googleContent } from "@/resources/googleSignIn";
import { placeholders } from "@/resources/placeholders";
import { sharedContent } from "@/resources/shared";

const TIME_ZONES = Intl.supportedValuesOf("timeZone");

export default function SignUpForm({ google }: SignUpFormProps) {
  const router = useRouter();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();
  const markets = useHttp();
  const [availableMarkets, setAvailableMarkets] = useState<PublicMarket[]>([]);
  const [country, setCountry] = useState("");
  const market = availableMarkets.find((item) => item.country === country);
  const timeZoneOptions = useMemo(() => TIME_ZONES.map((zone) => ({ value: zone, label: zone })), []);

  const { sendHttpRequest: loadMarkets } = markets;
  useEffect(() => {
    loadMarkets({
      requestConfig: { url: AUTH_API.MARKETS, method: HttpMethod.Get },
      successRes: (res) => {
        const list = res.data.data.markets as PublicMarket[];
        setAvailableMarkets(list);
        setCountry(list[0]?.country ?? "");
      },
    });
  }, [loadMarkets]);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = {
      organizationName: formText(form, "organizationName"),
      country,
      currency: formText(form, "currency").toUpperCase(),
      timezone: formText(form, "timezone"),
      firstName: formText(form, "firstName"),
      lastName: formText(form, "lastName"),
      email: formText(form, "email"),
      password: String(form.get("password") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
    };

    // Checked here for instant feedback; the API validates again.
    if (!AUTH_RULES.EMAIL_PATTERN.test(body.email)) return setError(invalidEmailMessage);
    if (body.password !== body.confirmPassword) return setError(signUpContent.passwordsDiffer);

    sendHttpRequest({
      requestConfig: { url: AUTH_API.SIGN_UP, method: HttpMethod.Post, body },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        formElement.reset();
        router.push(verifyEmailUrl((res.data.data as PendingVerification).email));
      },
      // Sent again with the same key, a sign-up that went through answers
      // the same way and makes no second account (A1).
      onTimeout: () => setError(sharedContent.maybeDone),
    });
  };

  return (
    <AuthCard
      title={signUpContent.title}
      description={signUpContent.description}
      footer={
        <>
          {signUpContent.switchPrompt}{" "}
          <Link href={ROUTES.SIGN_IN} className="font-inter-600 text-c1a5c48 underline underline-offset-4">
            {signUpContent.switchLink}
          </Link>
        </>
      }
    >
      {google !== GoogleOffer.None && (
        <>
          <GoogleButton offer={google} label={googleContent.signUp} />
          <OrLine />
        </>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={error ?? markets.error} />
        <Input label={signUpContent.organizationName} placeholder={placeholders.companyName} name="organizationName" autoComplete="organization" required />
        <Select
          label={signUpContent.country}
          name="country"
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          options={availableMarkets.map((item) => ({ value: item.country, label: item.name }))}
        />
        {/* Keyed by country so the market's defaults fill in when it changes. */}
        <div key={market?.country ?? "none"} className="grid gap-5 sm:grid-cols-2">
          <Input
            label={signUpContent.currency}
            placeholder={placeholders.currency(market?.currency)}
            name="currency"
            defaultValue={market?.currency}
            maxLength={3}
            hint={signUpContent.currencyHint}
            required
          />
          <Select label={signUpContent.timezone} name="timezone" defaultValue={market?.timezone} options={timeZoneOptions} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={signUpContent.firstName} placeholder={placeholders.firstName} name="firstName" autoComplete="given-name" required />
          <Input label={signUpContent.lastName} placeholder={placeholders.lastName} name="lastName" autoComplete="family-name" required />
        </div>
        <Input label={signUpContent.email} placeholder={placeholders.email} name="email" type="email" autoComplete="email" required />
        <Input
          label={signUpContent.password}
          name="password"
          type="password"
          autoComplete="new-password"
          hint={signUpContent.passwordHint}
          required
        />
        <Input label={signUpContent.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" required />
        <Button type="submit" isLoading={isLoading} disabled={!market}>
          {signUpContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
