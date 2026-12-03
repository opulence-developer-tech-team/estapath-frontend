"use client";

import { SubmitEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { resetPasswordContent, signUpContent } from "@/resources/auth";
import { formText, withQuery } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

export default function ResetPasswordForm() {
  const router = useRouter();
  const email = useSearchParams().get(AUTH_QUERY_KEYS.EMAIL) ?? "";
  const { isLoading, error, setError, sendHttpRequest } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      email: formText(form, "email"),
      otp: formText(form, "otp"),
      newPassword: String(form.get("newPassword") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
    };
    if (body.newPassword !== body.confirmPassword) return setError(signUpContent.passwordsDiffer);

    sendHttpRequest({
      requestConfig: { url: AUTH_API.RESET_PASSWORD, method: HttpMethod.Post, body },
      successRes: () => router.replace(withQuery(ROUTES.SIGN_IN, { [AUTH_QUERY_KEYS.PASSWORD_CHANGED]: "1" })),
    });
  };

  return (
    <AuthCard title={resetPasswordContent.title} description={resetPasswordContent.description}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Input label={resetPasswordContent.email} name="email" type="email" defaultValue={email} autoComplete="email" required />
        <Input
          label={resetPasswordContent.code}
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={AUTH_RULES.OTP_LENGTH}
          required
          className="tracking-[0.4em]"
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
