"use client";

import { SubmitEvent, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDispatch } from "react-redux";
import AuthCard from "@/components/auth/AuthCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Spinner from "@/components/shared/Spinner";
import { useHttp } from "@/hooks/useHttp";
import { AUTH_QUERY_KEYS } from "@/constants/auth";
import { TEAM_API } from "@/constants/team";
import { acceptInviteContent, signUpContent } from "@/resources/auth";
import { sharedContent } from "@/resources/shared";
import { ROLE_LABELS } from "@/resources/team";
import { authActions } from "@/store/redux/auth-slice";
import { AppDispatch } from "@/store/redux";
import { InvitationPreview, SignedInAccount } from "@/types/user";
import { formText } from "@/utils/auth";
import { firstPageFor } from "@/utils/navigation";
import { HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

export default function AcceptInviteForm() {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const token = useSearchParams().get(AUTH_QUERY_KEYS.TOKEN) ?? "";
  const preview = useHttp();
  const accept = useHttp();
  const [invitation, setInvitation] = useState<InvitationPreview | null>(null);

  const { sendHttpRequest: loadPreview } = preview;
  useEffect(() => {
    if (!token) return;
    loadPreview({
      requestConfig: { url: `${TEAM_API.ACCEPT_INVITATION}/${encodeURIComponent(token)}`, method: HttpMethod.Get },
      successRes: (res) => setInvitation(res.data.data.invitation as InvitationPreview),
    });
  }, [token, loadPreview]);

  if (!token || preview.error) {
    return (
      <AuthCard title={acceptInviteContent.title("your team")}>
        <FormError message={preview.error ?? acceptInviteContent.missingToken} />
      </AuthCard>
    );
  }

  if (!invitation) {
    return (
      <AuthCard title={acceptInviteContent.checking}>
        <div role="status" className="flex items-center justify-center gap-3 py-8 text-c14 text-c5b6b80">
          <Spinner className="size-5 text-c1a5c48" />
          {sharedContent.loading}
        </div>
      </AuthCard>
    );
  }

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = {
      token,
      firstName: formText(form, "firstName"),
      lastName: formText(form, "lastName"),
      password: String(form.get("password") ?? ""),
      confirmPassword: String(form.get("confirmPassword") ?? ""),
    };
    if (body.password !== body.confirmPassword) return accept.setError(signUpContent.passwordsDiffer);

    accept.sendHttpRequest({
      requestConfig: { url: TEAM_API.ACCEPT_INVITATION, method: HttpMethod.Post, body },
      successRes: (res) => {
        // Next keeps visited pages mounted: clear the form so a signed-out
        // page never still holds a password (or code) someone could reuse.
        formElement.reset();
        const account = res.data.data as SignedInAccount;
        dispatch(authActions.setAccount(account));
        router.replace(firstPageFor(account));
      },
      // The same password again within minutes signs the person in (A1).
      onTimeout: () => accept.setError(sharedContent.maybeDone),
    });
  };

  return (
    <AuthCard
      title={acceptInviteContent.title(invitation.organizationName)}
      description={acceptInviteContent.description(ROLE_LABELS[invitation.role])}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <FormError message={accept.error} />
        <Input label={acceptInviteContent.email} value={invitation.email} readOnly disabled />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={acceptInviteContent.firstName} placeholder={placeholders.firstName} name="firstName" defaultValue={invitation.firstName} autoComplete="given-name" required />
          <Input label={acceptInviteContent.lastName} placeholder={placeholders.lastName} name="lastName" autoComplete="family-name" required />
        </div>
        <Input
          label={acceptInviteContent.password}
          name="password"
          type="password"
          autoComplete="new-password"
          hint={signUpContent.passwordHint}
          required
        />
        <Input label={acceptInviteContent.confirmPassword} name="confirmPassword" type="password" autoComplete="new-password" required />
        <Button type="submit" isLoading={accept.isLoading}>
          {acceptInviteContent.submit}
        </Button>
      </form>
    </AuthCard>
  );
}
