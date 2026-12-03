"use client";

import { SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { platformActions } from "@/store/redux/platform-slice";
import { AppDispatch } from "@/store/redux";
import { PublicPlatformAdmin } from "@/types/user";
import { formText } from "@/utils/auth";
import { HttpMethod } from "@/utils/enum";

export default function PlatformLoginForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isLoading, error, sendHttpRequest } = useHttp();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    sendHttpRequest({
      requestConfig: {
        url: PLATFORM_API.LOGIN,
        method: HttpMethod.Post,
        body: { email: formText(form, "email"), password: String(form.get("password") ?? "") },
      },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        formElement.reset();
        dispatch(platformActions.setAdmin(res.data.data.admin as PublicPlatformAdmin));
        router.replace(ROUTES.PLATFORM_HOME);
      },
    });
  };

  return (
    <AuthCard title={platformContent.loginTitle} description={platformContent.loginDescription}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <Input label={platformContent.email} name="email" type="email" autoComplete="username" required />
        <Input label={platformContent.password} name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" isLoading={isLoading}>
          {platformContent.signIn}
        </Button>
      </form>
    </AuthCard>
  );
}
