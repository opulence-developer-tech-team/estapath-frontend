"use client";

import { SubmitEvent } from "react";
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
import { invalidEmailMessage, signInContent } from "@/resources/auth";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { PendingVerification } from "@/types/auth";
import { SignedInAccount } from "@/types/user";
import { formText, safeRedirect, verifyEmailUrl } from "@/utils/auth";
import { HttpMethod, MessageResponse } from "@/utils/enum";

export default function SignInForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = { email: formText(form, "email"), password: String(form.get("password") ?? "") };
    if (!AUTH_RULES.EMAIL_PATTERN.test(body.email)) return setError(invalidEmailMessage);

    sendHttpRequest({
      requestConfig: { url: AUTH_API.LOGIN, method: HttpMethod.Post, body },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        formElement.reset();
        // Right password, unverified email: the API has sent a code.
        if (res.data.message === MessageResponse.VerifyEmail) {
          router.push(verifyEmailUrl((res.data.data as PendingVerification).email));
          return;
        }
        dispatch(authActions.setAccount(res.data.data as SignedInAccount));
        // replace, not push: Back should not return to the sign-in form.
        router.replace(safeRedirect(searchParams.get(AUTH_QUERY_KEYS.REDIRECT_TO)));
      },
    });
  };

  return (
    <AuthCard
      title={signInContent.title}
      description={signInContent.description}
      footer={
        <>
          {signInContent.switchPrompt}{" "}
          <Link href={ROUTES.SIGN_UP} className="font-medium text-c0f766e">
            {signInContent.switchLink}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormNotice message={searchParams.has(AUTH_QUERY_KEYS.PASSWORD_CHANGED) ? signInContent.passwordChanged : null} />
        <FormError message={error} />
        <Input label={signInContent.email} name="email" type="email" autoComplete="email" required />
        <Input label={signInContent.password} name="password" type="password" autoComplete="current-password" required />
        <Link href={ROUTES.FORGOT_PASSWORD} className="-mt-1 self-end text-sm font-medium text-c0f766e">
          {signInContent.forgot}
        </Link>
        <Button type="submit" isLoading={isLoading}>
          {signInContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
