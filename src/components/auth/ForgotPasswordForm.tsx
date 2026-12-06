"use client";

import { SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { forgotPasswordContent, invalidEmailMessage } from "@/resources/auth";
import { formText, withQuery } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

export default function ForgotPasswordForm() {
  const router = useRouter();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = formText(new FormData(event.currentTarget), "email");
    if (!AUTH_RULES.EMAIL_PATTERN.test(email)) return setError(invalidEmailMessage);

    // The API answers the same whether or not the account exists.
    sendHttpRequest({
      requestConfig: { url: AUTH_API.REQUEST_PASSWORD_RESET, method: HttpMethod.Post, body: { email } },
      successRes: () => router.push(withQuery(ROUTES.RESET_PASSWORD, { [AUTH_QUERY_KEYS.EMAIL]: email })),
    });
  };

  return (
    <AuthCard
      title={forgotPasswordContent.title}
      description={forgotPasswordContent.description}
      footer={
        <Link href={ROUTES.SIGN_IN} className="font-inter-600 text-c1a5c48 underline underline-offset-4">
          {forgotPasswordContent.back}
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={error} />
        <Input label={forgotPasswordContent.email} placeholder={placeholders.email} name="email" type="email" autoComplete="email" required />
        <Button type="submit" isLoading={isLoading}>
          {forgotPasswordContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
