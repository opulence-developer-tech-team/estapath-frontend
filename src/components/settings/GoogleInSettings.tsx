"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { AUTH_API } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { googleContent, waysInContent } from "@/resources/googleSignIn";
import { GoogleInSettingsProps } from "@/types/googleSignIn";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { isInAppBrowser } from "@/utils/googleSignIn";

// Joining a Google account, or taking it off: the password first, each time.
export default function GoogleInSettings({ ways, onChanged }: GoogleInSettingsProps) {
  const { isLoading, error, setError, sendHttpRequest } = useHttp();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const snackbar = useSnackbar();
  const joined = ways.google;
  const action = joined ? waysInContent.takeOff : waysInContent.join;
  // Google refuses to open inside another app's browser.
  const blocked = !joined && isInAppBrowser(navigator.userAgent);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const body = { password: String(new FormData(formElement).get("password") ?? "") };
    sendHttpRequest({
      requestConfig: { url: joined ? AUTH_API.GOOGLE_TAKE_OFF : AUTH_API.GOOGLE_JOIN, method: HttpMethod.Post, body },
      successRes: (res) => {
        formElement.reset();
        if (!joined) {
          setLeaving(true);
          window.location.assign((res.data.data as { url: string }).url);
          return;
        }
        setAsking(false);
        snackbar.show({ message: waysInContent.takenOff });
        onChanged();
      },
      onTimeout: onChanged,
    });
  };

  const cancel = () => {
    setError(null);
    setAsking(false);
  };

  return (
    <section aria-labelledby="google-sign-in" className="mb-6 flex max-w-2xl flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <div>
        <h2 id="google-sign-in" className="text-c18 font-inter-700 text-c0f172a">
          {waysInContent.title}
        </h2>
        <p className="mt-1 text-c14 text-c5b6b80">{joined ? waysInContent.joined : waysInContent.notJoined}</p>
        {joined && <p className="mt-1 text-c16 font-inter-600 break-all text-c0f172a">{joined.email}</p>}
      </div>
      {!ways.hasPassword ? (
        <p className="text-c14 text-c5b6b80">{waysInContent.needsPassword}</p>
      ) : blocked ? (
        <p className="text-c14 text-c5b6b80">{googleContent.openInBrowser}</p>
      ) : asking ? (
        <form onSubmit={handleSubmit} aria-label={action} className="flex flex-col gap-4" noValidate>
          <FormError message={error} />
          <Input label={waysInContent.password} name="password" type="password" autoComplete="current-password" hint={joined ? waysInContent.takeOffWhy : waysInContent.passwordWhy} autoFocus required />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" isLoading={isLoading || leaving}>
              {joined ? waysInContent.takeOff : waysInContent.goOn}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={cancel}>
              {waysInContent.cancel}
            </Button>
          </div>
        </form>
      ) : (
        <Button variant={ButtonVariant.Secondary} onClick={() => setAsking(true)} className="sm:self-start">
          {action}
        </Button>
      )}
    </section>
  );
}
