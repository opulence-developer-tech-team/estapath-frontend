"use client";

import { openMessages } from "@/lib/openMessages";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import WaysInSettings from "@/components/settings/WaysInSettings";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_API, ROUTES } from "@/constants/auth";
import { securityContent } from "@/resources/settings";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

export default function SecuritySettings() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, sendHttpRequest } = useHttp();

  const logoutEverywhere = () => {
    if (!window.confirm(securityContent.confirmLogoutEverywhere)) return;
    sendHttpRequest({
      requestConfig: { url: AUTH_API.LOGOUT_EVERYWHERE, method: HttpMethod.Post },
      successRes: () => {
        openMessages.clear();
        dispatch(authActions.clear());
        router.replace(ROUTES.SIGN_IN);
      },
    });
  };

  return (
    <>
      <PageHeader title={securityContent.title} description={securityContent.description} />
      <WaysInSettings />
      <section aria-labelledby="sign-out-everywhere" className="flex max-w-2xl flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
        <div>
          <h2 id="sign-out-everywhere" className="text-c18 font-inter-700 text-c0f172a">
            {securityContent.logoutEverywhereTitle}
          </h2>
          <p className="mt-1 text-c14 text-c5b6b80">{securityContent.logoutEverywhereDescription}</p>
        </div>
        <FormError message={error} />
        <Button variant={ButtonVariant.Danger} isLoading={isLoading} onClick={logoutEverywhere} className="sm:self-start">
          {securityContent.logoutEverywhere}
        </Button>
      </section>
    </>
  );
}
