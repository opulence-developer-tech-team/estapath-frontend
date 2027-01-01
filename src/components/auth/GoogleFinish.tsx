"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AuthCard from "@/components/auth/AuthCard";
import SignInForm from "@/components/auth/SignInForm";
import FormError from "@/components/shared/FormError";
import Spinner from "@/components/shared/Spinner";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { GOOGLE_MESSAGES, googleContent } from "@/resources/googleSignIn";
import { GooglePending } from "@/types/googleSignIn";
import { GoogleOffer, GooglePage, HttpMethod } from "@/utils/enum";

const LINK = "inline-flex min-h-12 items-center font-inter-600 text-c1a5c48 underline underline-offset-4";

// Where Google's answer ends when it didn't sign the person in (doc 19 §D1).
// The address says nothing: what to show is asked for with an HttpOnly cookie.
export default function GoogleFinish({ offer }: { offer: GoogleOffer }) {
  const { error, sendHttpRequest } = useHttp();
  const [pending, setPending] = useState<GooglePending | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: AUTH_API.GOOGLE_PENDING, method: HttpMethod.Get },
      successRes: (res) => setPending(res.data.data as GooglePending),
    });
  }, [sendHttpRequest]);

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

  if (pending.page === GooglePage.Invited) {
    return (
      <AuthCard title={googleContent.invitedTitle} description={googleContent.invited(pending.companyName ?? googleContent.aCompany)}>
        <Link href={ROUTES.SIGN_IN} className={LINK}>
          {googleContent.backToSignIn}
        </Link>
      </AuthCard>
    );
  }

  if (pending.page === GooglePage.NewCompany) {
    return (
      <AuthCard title={googleContent.newCompanyTitle} description={googleContent.newCompany}>
        <Link href={ROUTES.SIGN_UP} className={LINK}>
          {googleContent.createAccount}
        </Link>
      </AuthCard>
    );
  }

  return <SignInForm google={offer} arrival={{ message: GOOGLE_MESSAGES[pending.page], email: pending.email }} />;
}
