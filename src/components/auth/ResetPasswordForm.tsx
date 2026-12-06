"use client";

import Link from "next/link";
import { SubmitEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { forgotPasswordContent, resetPasswordContent, signUpContent } from "@/resources/auth";
import { formText, withQuery } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

export default function ResetPasswordForm() {
  const router = useRouter();
  const email = useSearchParams().get(AUTH_QUERY_KEYS.EMAIL) ?? "";
  const { isLoading, error, setError, sendHttpRequest } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = {
      email: formText(form, "email"),
      otp: formText(form, "otp"),
      newPassword: String(form.get("newPassword") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
    };
    if (body.newPassword !== body.confirmPassword) return setError(signUpContent.passwordsDiffer);

    sendHttpRequest({
      requestConfig: { url: AUTH_API.RESET_PASSWORD, method: HttpMethod.Post, body },
      successRes: () => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        formElement.reset();
        router.replace(withQuery(ROUTES.SIGN_IN, { [AUTH_QUERY_KEYS.PASSWORD_CHANGED]: "1" }));
      },
    });
  };

  return (
    <AuthCard
      title={resetPasswordContent.title}
      description={resetPasswordContent.description}
      footer={
        <Link href={ROUTES.SIGN_IN} className="font-inter-600 text-c1a5c48 underline underline-offset-4">
          {forgotPasswordContent.back}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={error} />
        <Input label={resetPasswordContent.email} placeholder={placeholders.email} name="email" type="email" defaultValue={email} autoComplete="email" required />
        <Input
          label={resetPasswordContent.code} placeholder={placeholders.code}
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={AUTH_RULES.OTP_LENGTH}
          required
          className="text-center text-c20 font-inter-600 tabular-nums tracking-[0.4em] placeholder:tracking-normal placeholder:font-inter-400"
        />
        <Input
          label={resetPasswordContent.newPassword}
          name="newPassword"
          type="password"
          autoComplete="new-password"
          hint={signUpContent.passwordHint}
          required
        />
        <Input label={resetPasswordContent.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" required />
        <Button type="submit" isLoading={isLoading}>
          {resetPasswordContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
