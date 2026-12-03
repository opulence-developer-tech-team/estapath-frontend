"use client";

import { useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { TEAM_API } from "@/constants/team";
import { teamContent } from "@/resources/settings";
import { PERMISSION_LABELS, ROLE_LABELS } from "@/resources/team";
import { TeamMemberRowProps } from "@/types/dashboard";
import { PublicUser } from "@/types/user";
import { fullName } from "@/utils/format";
import { BadgeTone, ButtonVariant, HttpMethod, Permission, Role, UserStatus } from "@/utils/enum";

export default function TeamMemberRow({ member, isSelf, onChanged }: TeamMemberRowProps) {
  const { isLoading, error, sendHttpRequest } = useHttp();
  const isDeactivated = member.status === UserStatus.Deactivated;
  const name = fullName(member);

  const update = (path: string, body?: unknown) =>
    sendHttpRequest({
      requestConfig: { url: `${TEAM_API.USERS}/${member.id}/${path}`, method: HttpMethod.Patch, body },
      successRes: (res) => onChanged(res.data.data.user as PublicUser),
    });

  // The box ticks at once (on a slow network the reply can take seconds and
  // a user would tap again); it goes back if the change is refused.
  const [pendingPermissions, setPendingPermissions] = useState<Permission[] | null>(null);
  const shownPermissions = pendingPermissions ?? member.permissions;

  const togglePermission = (permission: Permission, enabled: boolean) => {
    const permissions = enabled ? [...shownPermissions, permission] : shownPermissions.filter((p) => p !== permission);
    setPendingPermissions(permissions);
    sendHttpRequest({
      requestConfig: { url: `${TEAM_API.USERS}/${member.id}/permissions`, method: HttpMethod.Patch, body: { permissions } },
      successRes: (res) => {
        setPendingPermissions(null);
        onChanged(res.data.data.user as PublicUser);
      },
      errorRes: () => setPendingPermissions(null),
    });
  };

  return (
    <li className="flex flex-col gap-3 p-4" aria-busy={isLoading}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">
            {name} {isSelf && <span className="text-c64748b">{teamContent.you}</span>}
          </p>
          <p className="truncate text-sm text-c64748b">{member.email}</p>
        </div>
        <StatusBadge
          label={isDeactivated ? teamContent.deactivated : teamContent.active}
          tone={isDeactivated ? BadgeTone.Bad : BadgeTone.Good}
        />
      </div>
      <FormError message={error} />
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-c64748b">{teamContent.role}</span>
          <select
            aria-label={`${teamContent.role} for ${name}`}
            value={member.role}
            disabled={isLoading || isDeactivated}
            onChange={(event) => update("role", { role: event.target.value })}
            className="h-11 rounded-lg border border-ce2e8f0 bg-cffffff px-3"
          >
            {Object.values(Role).map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </label>
        {!isSelf && (
          <Button
            variant={isDeactivated ? ButtonVariant.Secondary : ButtonVariant.Danger}
            disabled={isLoading}
            onClick={() => {
              if (isDeactivated) return update("reactivate");
              if (window.confirm(teamContent.confirmDeactivate(name))) update("deactivate");
            }}
          >
            {isDeactivated ? teamContent.reactivate : teamContent.deactivate}
          </Button>
        )}
      </div>
      {member.role === Role.SalesRep ? (
        <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
          <legend className="mb-1 text-sm text-c64748b">{teamContent.permissions}</legend>
          {Object.values(Permission).map((permission) => (
            <label key={permission} className="inline-flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-c0f766e"
                checked={shownPermissions.includes(permission)}
                disabled={isLoading || isDeactivated}
                onChange={(event) => togglePermission(permission, event.target.checked)}
              />
              {PERMISSION_LABELS[permission]}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="text-sm text-c64748b">{teamContent.allPermissions}</p>
      )}
    </li>
  );
}
