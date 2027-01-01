"use client";

import { SubmitEvent, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { AUTH_API, AUTH_RULES } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { resetPasswordContent, signUpContent } from "@/resources/auth";
import { waysInContent } from "@/resources/googleSignIn";
import { placeholders } from "@/resources/placeholders";
import { RootState } from "@/store/redux";
import { FirstPasswordFormProps } from "@/types/googleSignIn";
import { formText } from "@/utils/auth";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The first password of somebody who came by Google: a code to their email,
// then the password. They stay signed in.
export default function FirstPasswordForm({ onSet }: FirstPasswordFormProps) {
  const email = useSelector((state: RootState) => state.auth.user)!.email;
  const { isLoading, error, setError, sendHttpRequest } = useHttp();
  const sending = useHttp();
  const [sent, setSent] = useState(false);
  const snackbar = useSnackbar();

  const sendCode = () =>
    sending.sendHttpRequest({
      requestConfig: { url: AUTH_API.REQUEST_PASSWORD_RESET, method: HttpMethod.Post, body: { email } },
      successRes: () => setSent(true),
    });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = { otp: formText(form, "otp"), newPassword: String(form.get("newPassword") ?? ""), confirmPassword: String(form.get("confirmPassword") ?? "") };
    if (body.newPassword !== body.confirmPassword) return setError(signUpContent.passwordsDiffer);
    sendHttpRequest({
      requestConfig: { url: AUTH_API.FIRST_PASSWORD, method: HttpMethod.Post, body },
      successRes: () => {
        formElement.reset();
        snackbar.show({ message: waysInContent.passwordSet });
        onSet();
      },
      onTimeout: onSet,
    });
  };

  return (
    <section aria-labelledby="first-password" className="mb-6 flex max-w-2xl flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <div>
        <h2 id="first-password" className="text-c18 font-inter-700 text-c0f172a">
          {waysInContent.passwordTitle}
        </h2>
        <p role="status" className="mt-1 text-c14 break-words text-c5b6b80">
          {sent ? waysInContent.codeSent(email) : waysInContent.passwordDescription}
        </p>
      </div>
      <FormError message={sending.error} />
      {sent && (
        <form onSubmit={handleSubmit} aria-label={waysInContent.passwordTitle} className="flex flex-col gap-5" noValidate>
          <FormError message={error} />
          <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
          <Input label={resetPasswordContent.code} placeholder={placeholders.code} name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={AUTH_RULES.OTP_LENGTH} autoFocus required />
          <Input label={resetPasswordContent.newPassword} name="newPassword" type="password" autoComplete="new-password" hint={signUpContent.passwordHint} required />
          <Input label={resetPasswordContent.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" required />
          <Button type="submit" isLoading={isLoading} className="sm:self-start">
            {waysInContent.setPassword}
          </Button>
        </form>
      )}
      <Button variant={sent ? ButtonVariant.Secondary : ButtonVariant.Primary} isLoading={sending.isLoading} onClick={sendCode} className="sm:self-start">
        {sent ? waysInContent.sendAgain : waysInContent.sendCode}
      </Button>
    </section>
  );
}
