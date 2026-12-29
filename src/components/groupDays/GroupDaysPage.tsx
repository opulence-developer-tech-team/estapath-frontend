"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import GroupDayRow from "@/components/groupDays/GroupDayRow";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { ROUTES } from "@/constants/auth";
import { GROUP_DAY_NEW_PAGE, GROUP_DAYS_API } from "@/constants/groupDay";
import { groupDaysContent } from "@/resources/groupDays";
import { RootState } from "@/store/redux";
import { GroupDay, GroupDaysData } from "@/types/groupDay";
import { ServerScreenProps } from "@/types/serverData";
import { HttpMethod, Role } from "@/utils/enum";
import { InspectionDayStatus } from "@/utils/paperEnum";

// /inspections/days: every open group day, the soonest first, then the latest
// that ended (17 §C1). From an estate, only that estate's.
export default function GroupDaysPage({ initial, pending, estateId }: ServerScreenProps<[GroupDaysData]> & { estateId?: string }) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const server = useServerData(initial);
  const [days, setDays] = useState<GroupDay[] | null>(server.first?.[0].days ?? null);
  const { sendHttpRequest, error } = useHttp();
  useClearOnHide(() => setDays(null));

  const load = useCallback(
    () => sendHttpRequest({ requestConfig: { url: GROUP_DAYS_API, method: HttpMethod.Get, ...(estateId && { params: { estateId } }) }, successRes: (res) => setDays((res.data.data as GroupDaysData).days) }),
    [sendHttpRequest, estateId]
  );
  useEffect(() => {
    if (pending || server.takeServer()) return;
    load();
    // server is this screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, pending]);

  const groups = [
    { title: groupDaysContent.open, days: (days ?? []).filter((day) => day.status === InspectionDayStatus.Open) },
    { title: groupDaysContent.ended, days: (days ?? []).filter((day) => day.status !== InspectionDayStatus.Open) },
  ].filter((group) => group.days.length);

  return (
    <div data-ui-m>
      <Link href={ROUTES.INSPECTIONS} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {groupDaysContent.backToInspections}
      </Link>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <PageHeader title={groupDaysContent.title} description={groupDaysContent.description} />
        {isOwner && days && (
          <ButtonLink href={GROUP_DAY_NEW_PAGE} className="mb-6 shrink-0">
            {groupDaysContent.plan}
          </ButtonLink>
        )}
      </div>
      <FormError message={error} />
      {!days && !error && <LoadingState message={groupDaysContent.loading} />}
      {days?.length === 0 && <EmptyState message={isOwner ? groupDaysContent.empty : groupDaysContent.repEmpty} />}
      <div className="flex flex-col gap-6">
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title} className="flex flex-col gap-2">
            <h2 className="text-c16 font-inter-700 text-c0f172a">
              {group.title} <span className="tabular-nums text-c5b6b80">{group.days.length}</span>
            </h2>
            <ul className="divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
              {group.days.map((day) => (
                <GroupDayRow key={day.id} day={day} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
