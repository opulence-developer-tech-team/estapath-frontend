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
import { fullName, initials } from "@/utils/format";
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
    <li className="flex flex-col gap-4 p-4 sm:p-5" aria-busy={isLoading}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ce6f0ec text-c14 font-inter-700 text-c1a5c48">
            {initials(member)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-c16 font-inter-600 text-c0f172a">
              {name} {isSelf && <span className="font-inter-400 text-c5b6b80">{teamContent.you}</span>}
            </p>
            <p className="truncate text-c14 text-c5b6b80">{member.email}</p>
          </div>
        </div>
        <StatusBadge
          label={isDeactivated ? teamContent.deactivated : teamContent.active}
          tone={isDeactivated ? BadgeTone.Bad : BadgeTone.Good}
        />
      </div>
      <FormError message={error} />
      <div className="flex flex-col gap-4 rounded-c12 bg-cf8fafc p-3 sm:flex-row sm:items-end sm:justify-between sm:p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
          <label className="flex flex-col gap-2 text-c14">
            <span className="font-inter-500 text-c0f172a">{teamContent.role}</span>
            <select
              aria-label={`${teamContent.role} for ${name}`}
              value={member.role}
              disabled={isLoading || isDeactivated}
              onChange={(event) => update("role", { role: event.target.value })}
              className="h-11 min-w-44 rounded-c12 border border-c7c8ba1 bg-cffffff px-3 text-c16 text-c0f172a disabled:bg-cf8fafc"
            >
              {Object.values(Role).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </label>
          {member.role === Role.SalesRep ? (
            <fieldset className="flex flex-col gap-1">
              <legend className="mb-1 text-c14 font-inter-500 text-c0f172a">{teamContent.permissions}</legend>
              <div className="flex flex-wrap gap-x-5">
                {Object.values(Permission).map((permission) => (
                  <label key={permission} className="inline-flex min-h-11 items-center gap-2 text-c14 text-c334155">
                    <input
                      type="checkbox"
                      className="size-5 accent-c1a5c48"
                      checked={shownPermissions.includes(permission)}
                      disabled={isLoading || isDeactivated}
                      onChange={(event) => togglePermission(permission, event.target.checked)}
                    />
                    {PERMISSION_LABELS[permission]}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-c14 text-c5b6b80 sm:pb-3">{teamContent.allPermissions}</p>
          )}
        </div>
        {!isSelf && (
          <Button
            variant={isDeactivated ? ButtonVariant.Secondary : ButtonVariant.Danger}
            disabled={isLoading}
            className="h-11 sm:shrink-0"
            onClick={() => {
              if (isDeactivated) return update("reactivate");
              if (window.confirm(teamContent.confirmDeactivate(name))) update("deactivate");
            }}
          >
            {isDeactivated ? teamContent.reactivate : teamContent.deactivate}
          </Button>
        )}
      </div>
    </li>
  );
}
