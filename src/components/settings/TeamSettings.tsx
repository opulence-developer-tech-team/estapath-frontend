"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import InviteForm from "@/components/settings/InviteForm";
import InvitationRow from "@/components/settings/InvitationRow";
import TeamMemberRow from "@/components/settings/TeamMemberRow";
import { useHttp } from "@/hooks/useHttp";
import { useWindowFocus } from "@/hooks/useWindowFocus";
import { TEAM_API } from "@/constants/team";
import { teamContent } from "@/resources/settings";
import { RootState } from "@/store/redux";
import { PublicInvitation, PublicUser } from "@/types/user";
import { HttpMethod } from "@/utils/enum";

export default function TeamSettings() {
  const self = useSelector((state: RootState) => state.auth.user);
  const users = useHttp();
  const invitations = useHttp();
  const [members, setMembers] = useState<PublicUser[]>([]);
  const [pending, setPending] = useState<PublicInvitation[]>([]);

  const { sendHttpRequest: loadUsers } = users;
  const { sendHttpRequest: loadInvitations } = invitations;

  const refreshInvitations = useCallback(
    () =>
      loadInvitations({
        requestConfig: { url: TEAM_API.INVITATIONS, method: HttpMethod.Get },
        successRes: (res) => setPending(res.data.data.invitations as PublicInvitation[]),
      }),
    [loadInvitations]
  );

  useEffect(() => {
    loadUsers({
      requestConfig: { url: TEAM_API.USERS, method: HttpMethod.Get },
      successRes: (res) => setMembers(res.data.data.users as PublicUser[]),
    });
    refreshInvitations();
  }, [loadUsers, refreshInvitations]);

  // Pending invitations change when someone accepts on their own device, so
  // they reload when the owner comes back to this page (QA2 answer 6). No
  // polling.
  useWindowFocus(refreshInvitations);

  const replaceMember = (updated: PublicUser) => setMembers((list) => list.map((m) => (m.id === updated.id ? updated : m)));

  return (
    <>
      <PageHeader title={teamContent.title} description={teamContent.description} />
      <div className="flex flex-col gap-8">
        <InviteForm onInvited={refreshInvitations} />

        <section aria-labelledby="team-heading">
          <h2 id="team-heading" className="mb-3 text-c18 font-inter-700 text-c0f172a">
            {teamContent.membersTitle} {members.length > 0 && <span className="font-inter-500 text-c5b6b80 tabular-nums">({members.length})</span>}
          </h2>
          <FormError message={users.error} />
          <ul className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            {members.map((member) => (
              <TeamMemberRow key={member.id} member={member} isSelf={member.id === self?.id} onChanged={replaceMember} />
            ))}
          </ul>
        </section>

        <section aria-labelledby="pending-heading">
          <h2 id="pending-heading" className="mb-3 text-c18 font-inter-700 text-c0f172a">
            {teamContent.pendingTitle}
          </h2>
          <FormError message={invitations.error} />
          {pending.length === 0 ? (
            <EmptyState message={teamContent.noPending} />
          ) : (
            <ul className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {pending.map((invitation) => (
                <InvitationRow key={invitation.id} invitation={invitation} onChanged={refreshInvitations} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
