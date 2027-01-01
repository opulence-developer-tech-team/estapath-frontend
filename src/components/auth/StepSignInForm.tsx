"use client";

import { SubmitEvent, useEffect, useRef, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { AUTH_RULES } from "@/constants/auth";
import { invalidEmailMessage } from "@/resources/auth";
import { StepSignInFormProps } from "@/types/auth";
import { formText } from "@/utils/auth";
import { SignInStep } from "@/utils/enum";

// Step-by-step sign-in (UI-M G), for the company sign-in and the staff
// console alike: the email, then the password on the next step.
// - Account privacy: the email step never asks the server anything. Every
//   well-formed email goes on to the password step, so the page can't tell
//   whether an account exists; the server's answer to the password is the
//   same as before (wrong password, lockout, throttling all unchanged).
// - Password managers: the password step keeps the email in a hidden
//   username field, so the saved password is offered and saved as before.
export default function StepSignInForm({ labels, isLoading, error, setError, onSubmit, notice, forgotLink, startEmail, otherWay }: StepSignInFormProps) {
  const [step, setStep] = useState(startEmail ? SignInStep.Password : SignInStep.Email);
  const [email, setEmail] = useState(startEmail ?? "");
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  // Focus follows the step, for keyboard and screen-reader users (not on
  // first load: the page's own focus order stands).
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    (step === SignInStep.Password ? passwordField : emailField).current?.focus();
  }, [step]);

  const toPassword = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = formText(new FormData(event.currentTarget), "email");
    if (!AUTH_RULES.EMAIL_PATTERN.test(value)) return setError(invalidEmailMessage);
    setError(null);
    setEmail(value);
    moved.current = true;
    setStep(SignInStep.Password);
  };

  const backToEmail = () => {
    setError(null);
    moved.current = true;
    setStep(SignInStep.Email);
  };

  // Signed in: back to an empty email step. Next keeps visited pages mounted,
  // so a signed-out page must never still show the account or hold a password.
  const restart = () => {
    moved.current = false;
    setEmail("");
    setStep(SignInStep.Email);
  };

  const signIn = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const password = String(new FormData(formElement).get("password") ?? "");
    onSubmit({ email, password }, () => {
      formElement.reset();
      restart();
    });
  };

  if (step === SignInStep.Email) {
    return (
      <>
        <form key={SignInStep.Email} onSubmit={toPassword} className="flex flex-col gap-6" noValidate>
          <FormError message={error} />
          {notice}
          <Input
            ref={emailField}
            label={labels.email}
            name="email"
            type="email"
            autoComplete="username"
            placeholder={labels.emailPlaceholder}
            defaultValue={email}
            required
          />
          <Button type="submit">{labels.next}</Button>
        </form>
        {otherWay}
      </>
    );
  }

  return (
    <form key={SignInStep.Password} onSubmit={signIn} className="flex flex-col gap-6" noValidate>
      <FormError message={error} />
      {notice}
      <div className="flex flex-col gap-1">
        <p className="text-c14 text-c5b6b80">{labels.signingInAs}</p>
        <p className="text-c16 font-inter-600 break-all text-c0f172a" data-testid="sign-in-email">
          {email}
        </p>
        <button
          type="button"
          onClick={backToEmail}
          className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
        >
          {labels.useAnotherEmail}
        </button>
      </div>
      {/* For password managers: the account this password belongs to. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <Input ref={passwordField} label={labels.password} name="password" type="password" autoComplete="current-password" required />
      {forgotLink}
      <Button type="submit" isLoading={isLoading}>
        {labels.submit}
      </Button>
    </form>
  );
}
