"use client";

import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { teamContent } from "@/resources/settings";
import { ROLE_LABELS } from "@/resources/team";
import { InvitationRowProps } from "@/types/dashboard";
import { formatDateTime } from "@/utils/format";
import { BadgeTone, ButtonVariant, HttpMethod } from "@/utils/enum";

export default function InvitationRow({ invitation, onChanged }: InvitationRowProps) {
  const { isLoading, error, sendHttpRequest } = useHttp();

  const act = (path: string, method: HttpMethod) =>
    sendHttpRequest({
      requestConfig: { url: `${TEAM_API.INVITATIONS}/${invitation.id}/${path}`, method },
      successRes: onChanged,
    });

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-c16 font-inter-600 text-c13201b">{invitation.email}</p>
          <StatusBadge
            label={invitation.isExpired ? teamContent.expired : teamContent.pending}
            tone={invitation.isExpired ? BadgeTone.Overdue : BadgeTone.Pending}
          />
        </div>
        <p className="mt-1 text-c14 text-c55625c">
          {ROLE_LABELS[invitation.role]}
          {!invitation.isExpired && (
            <>
              {" · "}
              {teamContent.expiresPrefix} <time dateTime={invitation.expiresAt}>{formatDateTime(invitation.expiresAt)}</time>
            </>
          )}
        </p>
        <FormError message={error} />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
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
