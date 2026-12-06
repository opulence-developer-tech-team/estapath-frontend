"use client";

import { SubmitEvent } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { teamContent } from "@/resources/settings";
import { ROLE_LABELS } from "@/resources/team";
import { InviteFormProps } from "@/types/dashboard";
import { formText } from "@/utils/auth";
import { HttpMethod, Role } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { useSnackbar } from "@/components/shell/SnackbarProvider";

const ROLE_OPTIONS = Object.values(Role).map((role) => ({ value: role, label: ROLE_LABELS[role] }));

export default function InviteForm({ onInvited }: InviteFormProps) {
  const { isLoading, error, sendHttpRequest } = useHttp();
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = { email: formText(form, "email"), firstName: formText(form, "firstName"), role: formText(form, "role") };

    sendHttpRequest({
      requestConfig: { url: TEAM_API.INVITATIONS, method: HttpMethod.Post, body },
      successRes: () => {
        snackbar.show({ message: teamContent.invited(body.email) });
        formElement.reset();
        onInvited();
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
      <div>
        <h2 className="text-c18 font-inter-700 text-c0f172a">{teamContent.inviteTitle}</h2>
        <p className="mt-1 text-c14 text-c5b6b80">{teamContent.inviteDescription}</p>
      </div>
      <FormError message={error} />
      <div className="grid gap-5 md:grid-cols-3">
        <Input label={teamContent.inviteEmail} placeholder={placeholders.email} name="email" type="email" autoComplete="off" required />
        <Input label={teamContent.inviteFirstName} placeholder={placeholders.firstName} name="firstName" autoComplete="off" />
        <Select label={teamContent.inviteRole} name="role" defaultValue={Role.SalesRep} options={ROLE_OPTIONS} />
      </div>
      <Button type="submit" isLoading={isLoading} className="sm:self-start">
        {teamContent.inviteSubmit}
      </Button>
    </form>
  );
}
