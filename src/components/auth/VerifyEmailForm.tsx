"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import SignUpPasswordStep from "@/components/auth/SignUpPasswordStep";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { signInContent, verifyEmailContent } from "@/resources/auth";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { CodeProof, PasswordNeeded } from "@/types/auth";
import { SignedInAccount } from "@/types/user";
import { formText } from "@/utils/auth";
import { firstPageFor } from "@/utils/navigation";
import { HttpMethod, MessageResponse } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { sharedContent } from "@/resources/shared";

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyEmailForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const email = useSearchParams().get(AUTH_QUERY_KEYS.EMAIL) ?? "";
  const verify = useHttp();
  const resend = useHttp();
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();
  const [secondsLeft, setSecondsLeft] = useState(RESEND_COOLDOWN_SECONDS);
  // The right code, waiting for a password (doc 19 §D9).
  const [proved, setProved] = useState<(PasswordNeeded & { otp: string }) | null>(null);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  if (!email) {
    return (
      <AuthCard title={verifyEmailContent.title}>
        <p className="text-c16 text-c5b6b80">{verifyEmailContent.missingEmail}</p>
        <Link href={ROUTES.SIGN_IN} className="mt-4 inline-flex min-h-11 items-center text-c16 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {signInContent.title}
        </Link>
      </AuthCard>
    );
  }

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    send(formText(new FormData(formElement), "otp"), undefined, () => formElement.reset());
  };

  const send = (otp: string, proof?: CodeProof, done?: () => void) =>
    verify.sendHttpRequest({
      requestConfig: { url: AUTH_API.VERIFY_EMAIL, method: HttpMethod.Post, body: { email, otp, ...proof } },
      successRes: (res) => {
        done?.();
        if (res.data.message === MessageResponse.PasswordNeeded) return setProved({ ...(res.data.data as PasswordNeeded), otp });
        // Next keeps visited pages mounted: nothing of this stays on it.
        setProved(null);
        const account = res.data.data as SignedInAccount;
        dispatch(authActions.setAccount(account));
        router.replace(firstPageFor(account));
      },
      // The same code again within minutes signs the person in (A1).
      onTimeout: () => verify.setError(sharedContent.maybeDone),
    });

  const typeAnotherCode = () => {
    verify.setError(null);
    setProved(null);
  };

  const resendCode = () => {
    resend.sendHttpRequest({
      requestConfig: { url: AUTH_API.RESEND_OTP, method: HttpMethod.Post, body: { email } },
      successRes: (res) => {
        snackbar.show({ message: verifyEmailContent.resent });
        setSecondsLeft(res.data.data.resendAvailableInSeconds || RESEND_COOLDOWN_SECONDS);
      },
    });
  };

  if (proved) {
    return (
      <SignUpPasswordStep
        email={email}
        companyName={proved.companyName}
        isLoading={verify.isLoading}
        error={verify.error}
        setError={verify.setError}
        onSubmit={(proof) => send(proved.otp, proof)}
        onOtherCode={typeAnotherCode}
      />
    );
  }

  return (
    <AuthCard title={verifyEmailContent.title} description={verifyEmailContent.description(email)}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={verify.error ?? resend.error} />
        <Input
          label={verifyEmailContent.code} placeholder={placeholders.code}
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d*"
          maxLength={AUTH_RULES.OTP_LENGTH}
          hint={verifyEmailContent.codeHint}
          required
          className="text-center text-c20 font-inter-600 tabular-nums tracking-[0.4em] placeholder:tracking-normal placeholder:font-inter-400"
        />
        <Button type="submit" isLoading={verify.isLoading}>
          {verifyEmailContent.submit}
        </Button>
      </form>
      <p className="mt-5 border-t border-cf1f5f9 pt-4 text-center text-c14 text-c5b6b80">
        {verifyEmailContent.resendPrompt}{" "}
        {secondsLeft > 0 ? (
          <span className="tabular-nums">{verifyEmailContent.resendIn(secondsLeft)}</span>
        ) : (
          <button type="button" onClick={resendCode} disabled={resend.isLoading} className="min-h-11 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {verifyEmailContent.resend}
          </button>
        )}
      </p>
    </AuthCard>
  );
}
