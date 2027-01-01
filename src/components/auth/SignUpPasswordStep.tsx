"use client";

import { SubmitEvent, useState } from "react";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { signUpContent, signUpPasswordContent } from "@/resources/auth";
import { SignUpPasswordStepProps } from "@/types/auth";

const LINK = "inline-flex min-h-12 items-center text-left text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4";

// The code is right, but this isn't the browser that signed up (doc 19 §D9):
// the password chosen then, or a new one. A code alone never opens a company
// that somebody else may have started with this email.
export default function SignUpPasswordStep({ email, companyName, isLoading, error, setError, onSubmit, onOtherCode }: SignUpPasswordStepProps) {
  const [choosing, setChoosing] = useState(false);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (!choosing) return onSubmit({ password });
    const confirmPassword = String(form.get("confirmPassword") ?? "");
    if (password !== confirmPassword) return setError(signUpContent.passwordsDiffer);
    onSubmit({ newPassword: password, confirmPassword });
  };

  const change = () => {
    setError(null);
    setChoosing((value) => !value);
  };

  return (
    <AuthCard title={signUpPasswordContent.title} description={choosing ? signUpPasswordContent.chooseDescription(companyName) : signUpPasswordContent.description(companyName)}>
      {/* Keyed: a password typed for one is never carried to the other. */}
      <form key={String(choosing)} onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={error} />
        {/* For password managers: the account this password belongs to. */}
        <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
        {choosing ? (
          <>
            <Input label={signUpPasswordContent.newPassword} name="password" type="password" autoComplete="new-password" hint={signUpContent.passwordHint} autoFocus required />
            <Input label={signUpPasswordContent.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" required />
          </>
        ) : (
          <Input label={signUpPasswordContent.password} name="password" type="password" autoComplete="current-password" autoFocus required />
        )}
        <Button type="submit" isLoading={isLoading}>
          {choosing ? signUpPasswordContent.choose : signUpPasswordContent.submit}
        </Button>
      </form>
      <div className="mt-3 flex flex-col items-start">
        <button type="button" onClick={change} className={LINK}>
          {choosing ? signUpPasswordContent.iChoseOne : signUpPasswordContent.iDidNot}
        </button>
        <button type="button" onClick={onOtherCode} className={LINK}>
          {signUpPasswordContent.otherCode}
        </button>
      </div>
    </AuthCard>
  );
}
