"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FormNotice from "@/components/shared/FormNotice";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { signInContent, verifyEmailContent } from "@/resources/auth";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { SignedInAccount } from "@/types/user";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyEmailForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const email = useSearchParams().get(AUTH_QUERY_KEYS.EMAIL) ?? "";
  const verify = useHttp();
  const resend = useHttp();
  const [notice, setNotice] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  if (!email) {
    return (
      <AuthCard title={verifyEmailContent.title}>
        <p className="text-sm text-c64748b">{verifyEmailContent.missingEmail}</p>
        <Link href={ROUTES.SIGN_IN} className="mt-4 inline-block text-sm font-medium text-c0f766e">
          {signInContent.title}
        </Link>
      </AuthCard>
    );
  }

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice(null);
    const formElement = event.currentTarget;
    const otp = formText(new FormData(formElement), "otp");
    verify.sendHttpRequest({
      requestConfig: { url: AUTH_API.VERIFY_EMAIL, method: HttpMethod.Post, body: { email, otp } },
      successRes: (res) => {
        formElement.reset();
        dispatch(authActions.setAccount(res.data.data as SignedInAccount));
        router.replace(ROUTES.DASHBOARD);
      },
    });
  };

  const resendCode = () => {
    setNotice(null);
    resend.sendHttpRequest({
      requestConfig: { url: AUTH_API.RESEND_OTP, method: HttpMethod.Post, body: { email } },
      successRes: (res) => {
        setNotice(verifyEmailContent.resent);
        setSecondsLeft(res.data.data.resendAvailableInSeconds || RESEND_COOLDOWN_SECONDS);
      },
    });
  };

  return (
    <AuthCard title={verifyEmailContent.title} description={`${verifyEmailContent.description} ${email}.`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={verify.error ?? resend.error} />
        <FormNotice message={notice} />
        <Input
          label={verifyEmailContent.code}
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d*"
          maxLength={AUTH_RULES.OTP_LENGTH}
          required
          className="tracking-[0.4em]"
        />
        <Button type="submit" isLoading={verify.isLoading}>
          {verifyEmailContent.submit}
        </Button>
      </form>
      <p className="mt-4 text-sm text-c64748b">
        {verifyEmailContent.resendPrompt}{" "}
        {secondsLeft > 0 ? (
          verifyEmailContent.resendIn(secondsLeft)
        ) : (
          <button type="button" onClick={resendCode} disabled={resend.isLoading} className="font-medium text-c0f766e">
            {verifyEmailContent.resend}
          </button>
        )}
      </p>
    </AuthCard>
  );
}
