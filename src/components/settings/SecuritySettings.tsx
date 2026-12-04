"use client";

import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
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
        dispatch(authActions.clear());
        router.replace(ROUTES.SIGN_IN);
      },
    });
  };

  return (
    <>
      <PageHeader title={securityContent.title} description={securityContent.description} />
      <section className="flex max-w-xl flex-col gap-3 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4">
        <h2 className="font-inter-500">{securityContent.logoutEverywhereTitle}</h2>
        <p className="text-c14 text-c55625c">{securityContent.logoutEverywhereDescription}</p>
        <FormError message={error} />
        <Button variant={ButtonVariant.Danger} isLoading={isLoading} onClick={logoutEverywhere} className="sm:self-start">
          {securityContent.logoutEverywhere}
        </Button>
      </section>
    </>
  );
}
