"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { PLATFORM_API, supportTeamPage } from "@/constants/platform";
import { platformContent } from "@/resources/platform";
import { PublicSupportGrant } from "@/types/user";
import { formatDateTime } from "@/utils/format";
import { HttpMethod } from "@/utils/enum";

// The signed-in staff member's live grants, each opening a read-only view.
export default function SupportGrantsPanel() {
  const { sendHttpRequest, error } = useHttp();
  const [grants, setGrants] = useState<PublicSupportGrant[] | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: PLATFORM_API.SUPPORT_GRANTS, method: HttpMethod.Get },
      successRes: (res) => setGrants(res.data.data.grants as PublicSupportGrant[]),
    });
  }, [sendHttpRequest]);

  return (
    <>
      <PageHeader title={platformContent.supportTitle} description={platformContent.supportDescription} />
      <FormError message={error} />
      {!grants && !error && <p className="text-c14 text-c55625c">{platformContent.loading}</p>}
      {grants?.length === 0 && (
        <p className="rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4 text-c14 text-c55625c">{platformContent.noGrants}</p>
      )}
      {grants && grants.length > 0 && (
        <ul aria-label={platformContent.supportTitle} className="divide-y divide-ce7ece9 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card">
          {grants.map((grant) => (
            <li key={grant.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-inter-500 break-words">{grant.organizationName}</p>
                <p className="text-c14 break-words text-c55625c">
                  {grant.reason} · {platformContent.until(formatDateTime(grant.expiresAt))}
                </p>
              </div>
              <Link
                href={supportTeamPage(grant.organizationId)}
                aria-label={`${platformContent.openTeam}: ${grant.organizationName ?? ""}`}
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-c12 border border-cd5ddd9 px-4 text-c14 font-inter-500 hover:bg-ce7ece9"
              >
                {platformContent.openTeam}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
