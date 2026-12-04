"use client";

import { SubmitEvent, useCallback, useEffect, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import FormNotice from "@/components/shared/FormNotice";
import Input from "@/components/shared/Input";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { SUPPORT_GRANT_HOURS, TEAM_API } from "@/constants/team";
import { supportAccessContent } from "@/resources/settings";
import { PublicAuditEvent, PublicSupportGrant, SupportStaffMember } from "@/types/user";
import { actorLabel, describeEvent } from "@/resources/activity";
import { formText } from "@/utils/auth";
import { formatDateTime } from "@/utils/format";
import { AuditLogKind, BadgeTone, ButtonVariant, HttpMethod, SupportGrantStatus } from "@/utils/enum";

const DURATION_OPTIONS = SUPPORT_GRANT_HOURS.OPTIONS.map((hours) => ({
  value: String(hours),
  label: supportAccessContent.hours(hours),
}));

export default function SupportAccessSettings() {
  const loader = useHttp();
  const grantRequest = useHttp();
  const revokeRequest = useHttp();
  const [staff, setStaff] = useState<SupportStaffMember[]>([]);
  const [grants, setGrants] = useState<PublicSupportGrant[]>([]);
  const [activity, setActivity] = useState<PublicAuditEvent[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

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
    setNotice(null);
    const form = new FormData(event.currentTarget);
    const body = {
      platformAdminId: formText(form, "platformAdminId"),
      reason: formText(form, "reason"),
      durationHours: Number(formText(form, "durationHours")),
    };
    grantRequest.sendHttpRequest({
      requestConfig: { url: TEAM_API.SUPPORT_GRANTS, method: HttpMethod.Post, body },
      successRes: () => {
        setNotice(supportAccessContent.granted);
        refresh();
      },
    });
  };

  const revoke = (grant: PublicSupportGrant) =>
    revokeRequest.sendHttpRequest({
      requestConfig: { url: `${TEAM_API.SUPPORT_GRANTS}/${grant.id}/revoke`, method: HttpMethod.Patch },
      successRes: refresh,
    });

  return (
    <>
      <PageHeader title={supportAccessContent.title} description={supportAccessContent.description} />
      <div className="flex flex-col gap-6">
        <form onSubmit={handleGrant} className="flex flex-col gap-4 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4" noValidate>
          <FormError message={grantRequest.error ?? loader.error} />
          <FormNotice message={notice} />
          {staff.length === 0 ? (
            <p className="text-c14 text-c55625c">{supportAccessContent.noStaff}</p>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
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
              <Input label={supportAccessContent.reason} name="reason" required />
              <Button type="submit" isLoading={grantRequest.isLoading} className="sm:self-start">
                {supportAccessContent.grant}
              </Button>
            </>
          )}
        </form>

        <section>
          <h2 className="mb-2 font-inter-500">{supportAccessContent.grantsTitle}</h2>
          <FormError message={revokeRequest.error} />
          {grants.length === 0 ? (
            <p className="text-c14 text-c55625c">{supportAccessContent.noGrants}</p>
          ) : (
            <ul className="divide-y divide-ce7ece9 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card">
              {grants.map((grant) => (
                <li key={grant.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-inter-500">
                      {grant.platformAdminName}{" "}
                      <StatusBadge
                        label={grant.status}
                        tone={grant.status === SupportGrantStatus.Active ? BadgeTone.Good : BadgeTone.Neutral}
                      />
                    </p>
                    <p className="text-c14 text-c55625c">
                      {grant.reason} · {supportAccessContent.until(formatDateTime(grant.expiresAt))}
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

        <section>
          <h2 className="mb-2 font-inter-500">{supportAccessContent.activityTitle}</h2>
          {activity.length === 0 ? (
            <p className="text-c14 text-c55625c">{supportAccessContent.noActivity}</p>
          ) : (
            <ul className="divide-y divide-ce7ece9 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card text-c14">
              {activity.map((event) => (
                <li key={event.id} className="flex flex-col gap-1 p-3">
                  <span className="break-words">{describeEvent(event, AuditLogKind.Organization)}</span>
                  <span className="text-c12 text-c55625c">
                    {actorLabel(event, AuditLogKind.Organization)} ·{" "}
                    <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
