"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import BaselineForm from "@/components/metrics/BaselineForm";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { baselinesPath, MONTHS_TO_TYPE, NO_REP, performancePage } from "@/constants/metrics";
import { TEAM_API } from "@/constants/team";
import { metricsContent } from "@/resources/metrics";
import { RootState } from "@/store/redux";
import { Baselines, BaselineScreenProps } from "@/types/metrics";
import { PublicUser } from "@/types/user";
import { HttpMethod, LoadingShape, UserStatus } from "@/utils/enum";
import { addMonthsToDate, fullName, todayInZone } from "@/utils/format";
import { monthName } from "@/utils/metrics";

// What the company knew about a month before Estapath, for everyone or for one
// person (16 §9): one month at a time, corrected whenever they like.
export default function BaselineScreen({ month: asked, section, filters }: BaselineScreenProps) {
  const router = useRouter();
  const { timezone, locale } = useSelector((state: RootState) => state.auth.organization) ?? {};
  const { sendHttpRequest, error } = useHttp();
  const { sendHttpRequest: sendTeamRequest } = useHttp();
  const [person, setPerson] = useState(filters.person === NO_REP ? "" : (filters.person ?? ""));
  const [chosen, setChosen] = useState(asked);
  // Whose these are, so one person's are never shown under another's name.
  const [read, setRead] = useState<{ person: string; at: number; data: Baselines } | null>(null);
  const [team, setTeam] = useState<PublicUser[]>([]);
  const [asks, setAsks] = useState(0);

  useEffect(() => {
    let isLatest = true;
    sendHttpRequest({
      requestConfig: { url: baselinesPath(person), method: HttpMethod.Get },
      successRes: (res) => isLatest && setRead({ person, at: asks, data: res.data.data as Baselines }),
    });
    return () => {
      isLatest = false;
    };
  }, [sendHttpRequest, person, asks]);
  useEffect(() => {
    sendTeamRequest({ requestConfig: { url: TEAM_API.USERS, method: HttpMethod.Get }, successRes: (res) => setTeam(res.data.data.users as PublicUser[]) });
  }, [sendTeamRequest]);

  const back = performancePage(section, filters);
  const today = todayInZone(timezone ?? "UTC");
  const named = (month: string) => monthName(month, today, locale);
  const data = read?.person === person && read.at === asks ? read.data : null;
  const isMeasured = Boolean(data && asked && asked > data.lastMonth);
  const month = data && (chosen && chosen <= data.lastMonth ? chosen : data.lastMonth);
  const months = data ? [...new Set([month!, ...Array.from({ length: MONTHS_TO_TYPE }, (_, index) => addMonthsToDate(`${data.lastMonth}-01`, -index).slice(0, 7)), ...data.baselines.map((baseline) => baseline.month)])].sort().reverse() : [];
  const people = team.filter((user) => user.status === UserStatus.Active || user.id === person);

  return (
    <>
      <Link href={back} className="mb-4 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {metricsContent.back(metricsContent.sections[section])}
      </Link>
      <PageHeader title={metricsContent.earlierTitle} description={metricsContent.earlierIntro} />
      <div className="flex max-w-2xl flex-col gap-5">
        <Select
          label={metricsContent.earlierWhose}
          value={person}
          onChange={(event) => setPerson(event.target.value)}
          options={[
            { value: "", label: metricsContent.earlierEveryone },
            ...people.map((user) => ({ value: user.id, label: user.status === UserStatus.Active ? fullName(user) : metricsContent.earlierFormer(fullName(user)) })),
          ]}
        />
        {!data || !month ? (
          error ? <FormError message={error} /> : <LoadingState message={metricsContent.earlierLoading} shape={LoadingShape.Detail} />
        ) : (
          <>
            <Select label={metricsContent.earlierMonth} value={month} onChange={(event) => setChosen(event.target.value)} options={months.map((value) => ({ value, label: named(value) }))} />
            <p className="text-c14 text-c5b6b80">{isMeasured ? metricsContent.earlierMeasured(named(asked!), named(data.lastMonth)) : metricsContent.earlierLast(named(data.lastMonth))}</p>
            <BaselineForm key={`${month}|${person}|${read!.at}`} data={data} month={month} person={person || undefined} onSaved={() => router.push(back)} onReload={() => setAsks((count) => count + 1)} />
          </>
        )}
      </div>
    </>
  );
}
