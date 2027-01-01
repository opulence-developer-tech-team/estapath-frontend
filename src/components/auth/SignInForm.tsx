"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import GoogleButton from "@/components/auth/GoogleButton";
import OrLine from "@/components/auth/OrLine";
import StepSignInForm from "@/components/auth/StepSignInForm";
import { useHttp } from "@/hooks/useHttp";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { AUTH_API, AUTH_QUERY_KEYS, ROUTES } from "@/constants/auth";
import { signInContent } from "@/resources/auth";
import { googleContent } from "@/resources/googleSignIn";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { PendingVerification, SignInFormProps } from "@/types/auth";
import { SignedInAccount } from "@/types/user";
import { afterSignIn, verifyEmailUrl } from "@/utils/auth";
import { homeFor } from "@/utils/navigation";
import { GoogleOffer, HttpMethod, MessageResponse, SessionHintCookie } from "@/utils/enum";

// `arrival`: back from Google without being signed in (the page /google).
export default function SignInForm({ google, arrival }: SignInFormProps) {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const searchParams = useSearchParams();
  // The page asked for, kept by the API while the person was at Google.
  const redirectTo = arrival?.returnTo ?? searchParams.get(AUTH_QUERY_KEYS.REDIRECT_TO);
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
    checkSession({
      requestConfig: { url: AUTH_API.ME, method: HttpMethod.Get },
      successRes: (res) => setContinueTo(afterSignIn(redirectTo, homeFor((res.data.data as SignedInAccount).user))),
      errorRes: () => false,
    });
  }, [redirectTo, checkSession]);

  // The password step: the same request, and the same answers, as before
  // step-by-step sign-in.
  const signIn = ({ email, password }: { email: string; password: string }, restart: () => void) =>
    sendHttpRequest({
      // Right after Google, for the email it proved: the password once, and
      // the two are joined (doc 19 §D4, row 2).
      requestConfig:
        arrival?.joins && email === arrival.email
          ? { url: AUTH_API.GOOGLE_FINISH, method: HttpMethod.Post, body: { password } }
          : { url: AUTH_API.LOGIN, method: HttpMethod.Post, body: { email, password } },
      errorRes: (res) => {
        if (res.status !== 409 || !arrival?.onChanged) return true;
        arrival.onChanged();
        return false;
      },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        restart();
        // Right password, unverified email: the API has sent a code.
        if (res.data.message === MessageResponse.VerifyEmail) {
          router.push(verifyEmailUrl((res.data.data as PendingVerification).email));
          return;
        }
        const account = res.data.data as SignedInAccount;
        dispatch(authActions.setAccount(account));
        // replace, not push: Back should not return to the sign-in form.
        router.replace(afterSignIn(redirectTo, homeFor(account.user)));
      },
    });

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
      <StepSignInForm
        labels={signInContent}
        isLoading={isLoading}
        error={error}
        setError={setError}
        onSubmit={signIn}
        notice={
          continueTo ? (
            <p role="status" className="rounded-c12 border border-c047857/30 bg-cecfdf5 px-4 py-3 text-c14 font-inter-500 text-c047857">
              {signInContent.alreadySignedIn}{" "}
              <Link href={continueTo} className="font-inter-500 underline">
                {signInContent.continue}
              </Link>
            </p>
          ) : (
            arrival && (
              <p role="status" className="rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">
                {arrival.message}
              </p>
            )
          )
        }
        startEmail={arrival?.email}
        otherWay={
          google !== GoogleOffer.None && (
            <div>
              <OrLine />
              <GoogleButton offer={google} label={googleContent.signIn} hint={google === GoogleOffer.Button ? googleContent.ownersOnly : undefined} redirectTo={redirectTo} />
            </div>
          )
        }
        forgotLink={
          <Link href={ROUTES.FORGOT_PASSWORD} className="-mt-4 inline-flex min-h-12 items-center self-end text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {signInContent.forgot}
          </Link>
        }
      />
    </AuthCard>
  );
}
