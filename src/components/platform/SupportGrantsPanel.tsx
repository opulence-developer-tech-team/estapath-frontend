"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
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
      {!grants && !error && <LoadingState message={platformContent.loading} />}
      {grants?.length === 0 && <EmptyState message={platformContent.noGrants} />}
      {grants && grants.length > 0 && (
        <ul aria-label={platformContent.supportTitle} className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
          {grants.map((grant) => (
            <li key={grant.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="min-w-0">
                <p className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{grant.organizationName}</p>
                <p className="mt-1 text-c14 wrap-break-word text-c5b6b80">
                  {grant.reason} · <time dateTime={grant.expiresAt}>{platformContent.until(formatDateTime(grant.expiresAt))}</time>
                </p>
              </div>
              <Link
                href={supportTeamPage(grant.organizationId)}
                aria-label={`${platformContent.openTeam}: ${grant.organizationName ?? ""}`}
                className="inline-flex h-12 shrink-0 items-center justify-center rounded-c12 border border-ce2e8f0 bg-cffffff px-5 text-c16 font-inter-600 text-c0f172a hover:border-c7c8ba1 hover:bg-cf8fafc"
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
