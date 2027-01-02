"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AuthCard from "@/components/auth/AuthCard";
import GoogleCompanyForm from "@/components/auth/GoogleCompanyForm";
import SignInForm from "@/components/auth/SignInForm";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Spinner from "@/components/shared/Spinner";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { GOOGLE_MESSAGES, googleContent } from "@/resources/googleSignIn";
import { GooglePending } from "@/types/googleSignIn";
import { ButtonVariant, GoogleOffer, GooglePage, HttpMethod } from "@/utils/enum";

const LINK = "inline-flex min-h-12 items-center font-inter-600 text-c1a5c48 underline underline-offset-4";

// Where Google's answer ends when it didn't sign the person in (doc 19 §D1).
// The address says nothing: what to show is asked for with an HttpOnly cookie.
export default function GoogleFinish({ offer }: { offer: GoogleOffer }) {
  const { error, sendHttpRequest } = useHttp();
  const [pending, setPending] = useState<GooglePending | null>(null);

  // Counts the answers: a form of an older one starts again empty.
  const [read, setRead] = useState(0);
  const [ignoringInvitation, setIgnoringInvitation] = useState(false);

  // Again whenever finishing says that something changed meanwhile.
  const load = useCallback(
    () =>
      void sendHttpRequest({
        requestConfig: { url: AUTH_API.GOOGLE_PENDING, method: HttpMethod.Get },
        successRes: (res) => {
          setPending(res.data.data as GooglePending);
          setRead((count) => count + 1);
          setIgnoringInvitation(false);
        },
      }),
    [sendHttpRequest]
  );
  useEffect(load, [load]);

  if (!pending) {
    return (
      <AuthCard title={googleContent.title}>
        {error ? (
          <FormError message={error} />
        ) : (
          <p role="status" className="flex items-center gap-3 text-c16 text-c5b6b80">
            <Spinner />
            {googleContent.loading}
          </p>
        )}
        <Link href={ROUTES.SIGN_IN} className={`mt-4 ${LINK}`}>
          {googleContent.backToSignIn}
        </Link>
      </AuthCard>
    );
  }

  const asksName = pending.askFirstName || pending.askLastName;
  const ownCompany = (
    <AuthCard title={asksName ? googleContent.nameTooTitle : googleContent.newCompanyTitle} description={asksName ? googleContent.nameToo : googleContent.newCompany}>
      <GoogleCompanyForm key={read} pending={pending} onChanged={load} />
      <Link href={ROUTES.SIGN_IN} className={`mt-2 ${LINK}`}>
        {googleContent.backToSignIn}
      </Link>
    </AuthCard>
  );
  if (pending.page === GooglePage.NewCompany) return ownCompany;

  if (pending.page === GooglePage.Invited) {
    if (ignoringInvitation) return ownCompany;
    return (
      <AuthCard title={googleContent.invitedTitle} description={googleContent.invited(pending.companyName ?? googleContent.aCompany)}>
        <p className="text-c14 text-c5b6b80">{googleContent.ownCompanyWarning}</p>
        <Button variant={ButtonVariant.Secondary} onClick={() => setIgnoringInvitation(true)} className="mt-3 w-full">
          {googleContent.ownCompany}
        </Button>
        <Link href={ROUTES.SIGN_IN} className={`mt-2 ${LINK}`}>
          {googleContent.backToSignIn}
        </Link>
      </AuthCard>
    );
  }

  const message = GOOGLE_MESSAGES[pending.page];
  // Joining from Settings: they are signed in, so no sign-in form.
  if (pending.joining) {
    return (
      <AuthCard title={googleContent.title} description={message}>
        <Link href={ROUTES.SETTINGS_SECURITY} className={LINK}>
          {googleContent.backToSettings}
        </Link>
      </AuthCard>
    );
  }

  return <SignInForm key={read} google={offer} arrival={{ message, email: pending.email, returnTo: pending.returnTo, joins: pending.page === GooglePage.Password, onChanged: load }} />;
}
