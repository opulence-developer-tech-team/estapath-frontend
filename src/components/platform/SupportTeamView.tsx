"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { PLATFORM_API, supportTeamApi } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { ROLE_LABELS } from "@/resources/team";
import { teamContent } from "@/resources/settings";
import { PublicSupportGrant, PublicUser } from "@/types/user";
import { fullName } from "@/utils/format";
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
      <Link href={ROUTES.PLATFORM_SUPPORT} className="mb-4 inline-flex h-11 items-center text-c14 text-c1a5c48 underline">
        {platformContent.backToSupport}
      </Link>
      <PageHeader title={organizationName ? platformContent.teamTitle(organizationName) : platformContent.teamFallbackTitle} />
      <p role="note" className="mb-4 rounded-c12 border border-cf3d58a bg-cfff6df p-3 text-c14 text-c7a4a04">
        {platformContent.readOnlyNotice}
      </p>
      <FormError message={team.error} />
      {!users && !team.error && <p className="text-c14 text-c55625c">{platformContent.loading}</p>}
      {users?.length === 0 && <p className="text-c14 text-c55625c">{platformContent.noTeam}</p>}
      {users && users.length > 0 && (
        <ul aria-label={platformContent.teamFallbackTitle} className="divide-y divide-ce7ece9 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div className="min-w-0">
                <p className="truncate font-inter-500">{fullName(user)}</p>
                <p className="truncate text-c14 text-c55625c">
                  {user.email} · {ROLE_LABELS[user.role]}
                </p>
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
