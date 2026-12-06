"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import StepSignInForm from "@/components/auth/StepSignInForm";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { signInContent } from "@/resources/auth";
import { platformContent } from "@/resources/platform";
import { platformActions } from "@/store/redux/platform-slice";
import { AppDispatch } from "@/store/redux";
import { PublicPlatformAdmin } from "@/types/user";
import { HttpMethod } from "@/utils/enum";

export default function PlatformLoginForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, setError, sendHttpRequest } = useHttp();

  // The password step: the same request as before step-by-step sign-in.
  const signIn = (credentials: { email: string; password: string }, restart: () => void) =>
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.LOGIN, method: HttpMethod.Post, body: credentials },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        restart();
        dispatch(platformActions.setAdmin(res.data.data.admin as PublicPlatformAdmin));
        router.replace(ROUTES.PLATFORM_HOME);
      },
    });

  return (
    <AuthCard title={platformContent.loginTitle} description={platformContent.loginDescription}>
      <StepSignInForm
        labels={{ ...signInContent, email: platformContent.email, password: platformContent.password, submit: platformContent.signIn }}
        isLoading={isLoading}
        error={error}
        setError={setError}
        onSubmit={signIn}
      />
    </AuthCard>
  );
}
