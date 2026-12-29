"use client";

import { SubmitEvent, useCallback, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { SUPPORT_GRANT_HOURS, SUPPORT_PAGE, TEAM_API } from "@/constants/team";
import { supportAccessContent } from "@/resources/settings";
import { PublicAuditEvent, PublicSupportGrant, SupportStaffMember } from "@/types/user";
import { actorLabel, describeEvent } from "@/resources/activity";
import { formText } from "@/utils/auth";
import { formatDateTime } from "@/utils/format";
import { AuditLogKind, BadgeTone, ButtonVariant, HttpMethod, SupportGrantStatus } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { useSnackbar } from "@/components/shell/SnackbarProvider";

const DURATION_OPTIONS = SUPPORT_GRANT_HOURS.OPTIONS.map((hours) => ({
  value: String(hours),
  label: supportAccessContent.hours(hours),
}));

export default function SupportAccessSettings() {
  const loader = useHttp();
  const grantRequest = useHttp();
  const revokeRequest = useHttp();
  const [staff, setStaff] = useState<SupportStaffMember[]>([]);
  const [grants, setGrants] = useState<PublicSupportGrant[] | null>(null);
  const [activity, setActivity] = useState<PublicAuditEvent[] | null>(null);
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();

  const { sendHttpRequest: load } = loader;
  const refresh = useCallback(() => {
    load({
      requestConfig: { url: TEAM_API.SUPPORT_STAFF, method: HttpMethod.Get },
      successRes: (res) => setStaff(res.data.data.staff as SupportStaffMember[]),
    });
    load({
      requestConfig: { url: TEAM_API.SUPPORT_GRANTS, method: HttpMethod.Get },
      successRes: (res) => setGrants(res.data.data.grants as PublicSupportGrant[]),
    });
    load({
      requestConfig: { url: TEAM_API.SUPPORT_ACTIVITY, method: HttpMethod.Get },
      successRes: (res) => setActivity(res.data.data.events as PublicAuditEvent[]),
    });
  }, [load]);

  useEffect(refresh, [refresh]);

  const handleGrant = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      platformAdminId: formText(form, "platformAdminId"),
      reason: formText(form, "reason"),
      durationHours: Number(formText(form, "durationHours")),
    };
    grantRequest.sendHttpRequest({
      requestConfig: { url: TEAM_API.SUPPORT_GRANTS, method: HttpMethod.Post, body },
      successRes: () => {
        snackbar.show({ message: supportAccessContent.granted });
        refresh();
      },
    });
  };

  const revoke = (grant: PublicSupportGrant) =>
    revokeRequest.sendHttpRequest({
      requestConfig: { url: `${TEAM_API.SUPPORT_GRANTS}/${grant.id}/revoke`, method: HttpMethod.Patch },
      successRes: refresh,
    });

  // Live grants, then only the latest ended ones (the API sends newest first).
  const shownGrants = grants && [
    ...grants.filter((grant) => grant.status === SupportGrantStatus.Active),
    ...grants.filter((grant) => grant.status !== SupportGrantStatus.Active).slice(0, SUPPORT_PAGE.ENDED_GRANTS),
  ];
  const shownActivity = activity?.slice(0, SUPPORT_PAGE.ACTIVITY);

  return (
    <>
      <PageHeader title={supportAccessContent.title} description={supportAccessContent.description} />
      <div className="flex flex-col gap-8">
        <form onSubmit={handleGrant} className="flex flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
          <div>
            <h2 className="text-c18 font-inter-700 text-c0f172a">{supportAccessContent.grantTitle}</h2>
            <p className="mt-1 text-c14 text-c5b6b80">{supportAccessContent.grantDescription}</p>
          </div>
          <FormError message={grantRequest.error ?? loader.error} />
          {staff.length === 0 ? (
            <p className="text-c14 text-c5b6b80">{supportAccessContent.noStaff}</p>
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Select
                  label={supportAccessContent.staff}
                  name="platformAdminId"
                  options={staff.map((member) => ({ value: member.id, label: member.name }))}
                />
                <Select
                  label={supportAccessContent.duration}
                  name="durationHours"
                  defaultValue={String(SUPPORT_GRANT_HOURS.DEFAULT)}
                  options={DURATION_OPTIONS}
                />
              </div>
              <Input label={supportAccessContent.reason} placeholder={placeholders.supportReason} name="reason" required />
              <Button type="submit" isLoading={grantRequest.isLoading} className="sm:self-start">
                {supportAccessContent.grant}
              </Button>
            </>
          )}
        </form>

        <section aria-labelledby="grants-heading">
          <h2 id="grants-heading" className="mb-3 text-c18 font-inter-700 text-c0f172a">
            {supportAccessContent.grantsTitle}
          </h2>
          <FormError message={revokeRequest.error} />
          {shownGrants === null ? (
            <LoadingState message={supportAccessContent.loading} />
          ) : shownGrants.length === 0 ? (
            <EmptyState message={supportAccessContent.noGrants} />
          ) : (
            <ul className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {shownGrants.map((grant) => (
                <li key={grant.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-c16 font-inter-600 text-c0f172a">{grant.platformAdminName}</p>
                      <StatusBadge
                        label={grant.status}
                        tone={grant.status === SupportGrantStatus.Active ? BadgeTone.Good : BadgeTone.Neutral}
                      />
                    </div>
                    <p className="mt-1 text-c14 wrap-break-word text-c5b6b80">
                      {grant.reason} · <time dateTime={grant.expiresAt}>{supportAccessContent.until(formatDateTime(grant.expiresAt))}</time>
                    </p>
                  </div>
                  {grant.status === SupportGrantStatus.Active && (
                    <Button variant={ButtonVariant.Danger} disabled={revokeRequest.isLoading} onClick={() => revoke(grant)}>
                      {supportAccessContent.revoke}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="support-activity-heading">
          <h2 id="support-activity-heading" className="mb-3 text-c18 font-inter-700 text-c0f172a">
            {supportAccessContent.activityTitle}
          </h2>
          {!shownActivity ? (
            <LoadingState message={supportAccessContent.loading} />
          ) : shownActivity.length === 0 ? (
            <EmptyState message={supportAccessContent.noActivity} />
          ) : (
            <ul className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {shownActivity.map((event) => (
                <li key={event.id} className="flex flex-col gap-1 p-4 sm:px-6">
                  <p className="text-c14 font-inter-500 wrap-break-word text-c0f172a">{describeEvent(event, AuditLogKind.Organization)}</p>
                  <p className="text-c12 text-c5b6b80">
                    {actorLabel(event, AuditLogKind.Organization)} · <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
                  </p>
                </li>
              ))}
            </ul>
          )}
          {activity && activity.length > SUPPORT_PAGE.ACTIVITY && (
            <Link
              href={ROUTES.SETTINGS_ACTIVITY}
              className="mt-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4"
            >
              {supportAccessContent.seeAllActivity}
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
