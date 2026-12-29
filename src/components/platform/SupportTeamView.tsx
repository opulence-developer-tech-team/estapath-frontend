"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useParams } from "next/navigation";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API, supportTeamApi } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { ROLE_LABELS } from "@/resources/team";
import { teamContent } from "@/resources/settings";
import { PublicSupportGrant, PublicUser } from "@/types/user";
import { fullName, initials } from "@/utils/format";
import { BadgeTone, HttpMethod, UserStatus } from "@/utils/enum";

// One organisation's team, read-only, under the staff member's grant. The
// API refuses without a live grant and records every view.
export default function SupportTeamView() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const team = useHttp();
  const grants = useHttp();
  const [users, setUsers] = useState<PublicUser[] | null>(null);
  const [organizationName, setOrganizationName] = useState<string | null>(null);

  const { sendHttpRequest: loadTeam } = team;
  const { sendHttpRequest: loadGrants } = grants;

  useEffect(() => {
    loadTeam({
      requestConfig: { url: supportTeamApi(organizationId), method: HttpMethod.Get },
      successRes: (res) => setUsers(res.data.data.users as PublicUser[]),
    });
    loadGrants({
      requestConfig: { url: PLATFORM_API.SUPPORT_GRANTS, method: HttpMethod.Get },
      successRes: (res) => {
        const grant = (res.data.data.grants as PublicSupportGrant[]).find((item) => item.organizationId === organizationId);
        setOrganizationName(grant?.organizationName ?? null);
      },
    });
  }, [organizationId, loadTeam, loadGrants]);

  return (
    <>
      <Link
        href={ROUTES.PLATFORM_SUPPORT}
        className="mb-4 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
      >
        {platformContent.backToSupport}
      </Link>
      <PageHeader title={organizationName ? platformContent.teamTitle(organizationName) : platformContent.teamFallbackTitle} />
      <p role="note" className="mb-6 rounded-c12 border border-cf3d58a bg-cfff6df px-4 py-3 text-c14 font-inter-500 text-c7a4a04">
        {platformContent.readOnlyNotice}
      </p>
      <FormError message={team.error} />
      {!users && !team.error && <LoadingState message={platformContent.loading} />}
      {users?.length === 0 && <EmptyState message={platformContent.noTeam} />}
      {users && users.length > 0 && (
        <ul aria-label={platformContent.teamFallbackTitle} className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
          {users.map((user) => (
            <li key={user.id} className="flex items-start justify-between gap-3 p-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-ce6f0ec text-c14 font-inter-700 text-c1a5c48">
                  {initials(user)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-c16 font-inter-600 text-c0f172a">{fullName(user)}</p>
                  <p className="truncate text-c14 text-c5b6b80">{user.email}</p>
                  <p className="text-c14 text-c5b6b80">{ROLE_LABELS[user.role]}</p>
                </div>
              </div>
              <StatusBadge
                label={user.status === UserStatus.Deactivated ? teamContent.deactivated : teamContent.active}
                tone={user.status === UserStatus.Deactivated ? BadgeTone.Bad : BadgeTone.Good}
              />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
