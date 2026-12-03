"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { teamContent } from "@/resources/settings";
import { ROLE_LABELS } from "@/resources/team";
import { InvitationRowProps } from "@/types/dashboard";
import { formatDateTime } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

export default function InvitationRow({ invitation, onChanged }: InvitationRowProps) {
  const { isLoading, error, sendHttpRequest } = useHttp();

  const act = (path: string, method: HttpMethod) =>
    sendHttpRequest({
      requestConfig: { url: `${TEAM_API.INVITATIONS}/${invitation.id}/${path}`, method },
      successRes: onChanged,
    });

  return (
    <li className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="truncate font-medium">{invitation.email}</p>
        <p className="text-sm text-c64748b">
          {ROLE_LABELS[invitation.role]} ·{" "}
          {invitation.isExpired ? teamContent.expired : teamContent.expires(formatDateTime(invitation.expiresAt))}
        </p>
        <FormError message={error} />
      </div>
      <div className="flex gap-2">
        <Button variant={ButtonVariant.Secondary} disabled={isLoading} onClick={() => act("resend", HttpMethod.Post)}>
          {teamContent.resend}
        </Button>
        <Button variant={ButtonVariant.Danger} disabled={isLoading} onClick={() => act("revoke", HttpMethod.Patch)}>
          {teamContent.revoke}
        </Button>
      </div>
    </li>
  );
}
