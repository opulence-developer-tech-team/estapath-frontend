"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { AUTH_API, AUTH_QUERY_KEYS, AUTH_RULES, ROUTES } from "@/constants/auth";
import { invalidEmailMessage, signInContent } from "@/resources/auth";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { PendingVerification } from "@/types/auth";
import { SignedInAccount } from "@/types/user";
import { formText, safeRedirect, verifyEmailUrl } from "@/utils/auth";
import { HttpMethod, MessageResponse, SessionHintCookie } from "@/utils/enum";

export default function SignInForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();
  const { sendHttpRequest: checkSession } = useHttp();
  const [continueTo, setContinueTo] = useState<string | null>(null);
  const snackbar = useSnackbar();

  // UI-M: arriving from a password reset, the success is a snackbar.
  const passwordChanged = searchParams.has(AUTH_QUERY_KEYS.PASSWORD_CHANGED);
  useEffect(() => {
    if (passwordChanged) snackbar.show({ message: signInContent.passwordChanged });
  }, [passwordChanged, snackbar]);

  // Someone already signed in who lands here (Back after signing in, an old
  // bookmark) is told so, with a link on. Only the server can say the
  // session is live (one ended elsewhere leaves cookies behind), and the
  // page never navigates by itself: on a slow network the answer can arrive
  // after the user has moved on. Without a session the form simply stays.
  useEffect(() => {
    if (!document.cookie.split("; ").some((cookie) => cookie.startsWith(`${SessionHintCookie.User}=`))) return;
    const destination = safeRedirect(searchParams.get(AUTH_QUERY_KEYS.REDIRECT_TO));
    checkSession({
      requestConfig: { url: AUTH_API.ME, method: HttpMethod.Get },
      successRes: () => setContinueTo(destination),
      errorRes: () => false,
    });
  }, [searchParams, checkSession]);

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
          <Link href={ROUTES.SIGN_UP} className="font-inter-600 text-c1a5c48 underline underline-offset-4">
            {signInContent.switchLink}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
        <FormError message={error} />
        {continueTo && (
          <p role="status" className="rounded-c12 border border-c047857/30 bg-cecfdf5 px-4 py-3 text-c14 font-inter-500 text-c047857">
            {signInContent.alreadySignedIn}{" "}
            <Link href={continueTo} className="font-inter-500 underline">
              {signInContent.continue}
            </Link>
          </p>
        )}
        <Input label={signInContent.email} name="email" type="email" autoComplete="email" required />
        <Input label={signInContent.password} name="password" type="password" autoComplete="current-password" required />
        <Link href={ROUTES.FORGOT_PASSWORD} className="-mt-4 inline-flex min-h-12 items-center self-end text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {signInContent.forgot}
        </Link>
        <Button type="submit" isLoading={isLoading}>
          {signInContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
