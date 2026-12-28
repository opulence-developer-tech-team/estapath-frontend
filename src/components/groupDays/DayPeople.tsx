"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Select from "@/components/shared/Select";
import Sheet from "@/components/shared/Sheet";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { groupDayBuyersApi } from "@/constants/groupDay";
import { ADD_RESULTS, EARLIER_VISIT_LABELS, groupDaysContent } from "@/resources/groupDays";
import { RootState } from "@/store/redux";
import { AddedBuyer, DayPeopleProps, DayPerson } from "@/types/groupDay";
import { BadgeTone, ButtonVariant, ContactStop, HttpMethod } from "@/utils/enum";
import { AddResult, EarlierVisit, InspectionDayStatus } from "@/utils/paperEnum";
import { formatInZone } from "@/utils/format";

const LIST = "divide-y divide-cf1f5f9 overflow-hidden rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card";
const Who = ({ person, showRep, children }: { person: DayPerson; showRep: boolean; children: React.ReactNode }) => (
  <span className="flex min-w-0 flex-col gap-1">
    <span className="text-c16 font-inter-700 wrap-break-word text-c0f172a">{person.buyer.name}</span>
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-c14 text-c5b6b80">
      {children}
      {showRep && person.assignedTo && <span>{groupDaysContent.withRep(person.assignedTo)}</span>}
    </span>
  </span>
);

// Who must be told that the day changed or is off, each until somebody has
// told them (17 §B5, correction 13).
export function DayToTell({ data, showRep, onMessage }: DayPeopleProps) {
  const isOff = data.day.status === InspectionDayStatus.Cancelled;
  const title = isOff ? groupDaysContent.toTellOffTitle : groupDaysContent.toTellTitle;
  if (!data.toTell.length) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-c18 font-inter-700 text-c0f172a">
        {title} <span className="tabular-nums text-c5b6b80">{data.toTell.length}</span>
      </h2>
      <p className="text-c14 text-c334155">{isOff ? groupDaysContent.toTellOffHint : groupDaysContent.toTellHint}</p>
      <ul aria-label={title} className={LIST}>
        {data.toTell.map((person) => (
          <li key={person.buyer.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <Who person={person} showRep={showRep}>
              <span>{person.isComing ? groupDaysContent.wasComing : groupDaysContent.asked}</span>
              {person.stop && <StatusBadge label={person.stop === ContactStop.OptedOut ? groupDaysContent.optedOut : groupDaysContent.noNumber} tone={BadgeTone.Bad} />}
            </Who>
            <Button variant={ButtonVariant.Secondary} className="shrink-0 px-4" aria-label={groupDaysContent.tellFor(person.buyer.name)} onClick={() => onMessage(person.buyer)}>
              {groupDaysContent.tell}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Asked, and no answer yet: no seat and no visit until they say yes (17 §B2).
export function DayAsked({ data, showRep, onMessage, onChanged }: DayPeopleProps) {
  const { day, asked } = data;
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [adding, setAdding] = useState<DayPerson["buyer"] | null>(null);
  // A visit they already have there that week: the person chooses.
  const [visitAt, setVisitAt] = useState<string | null>(null);
  const [choice, setChoice] = useState(EarlierVisit.Move);
  const [refused, setRefused] = useState("");
  if (!asked.length || day.status !== InspectionDayStatus.Open) return null;

  const saidYes = (buyer: DayPerson["buyer"], earlierVisit?: EarlierVisit) => {
    setAdding(buyer);
    setRefused("");
    sendHttpRequest({
      requestConfig: { url: groupDayBuyersApi(day.id), method: HttpMethod.Post, body: { buyers: [{ buyerId: buyer.id, guests: 0, ...(earlierVisit && { earlierVisit }) }] } },
      successRes: (res) => {
        const [answer] = res.data.data.answers as AddedBuyer[];
        if (answer.result === AddResult.HasVisit) return setVisitAt(answer.visitAt ?? null);
        setVisitAt(null);
        if (answer.result === AddResult.NoSeat) return setRefused(groupDaysContent.noSeat(buyer.name));
        if (answer.result === AddResult.NotYours) return setRefused(groupDaysContent.notAdded(buyer.name, ADD_RESULTS[answer.result].label));
        onChanged(groupDaysContent.nowComing(buyer.name));
      },
    });
  };
  return (
    <section aria-label={groupDaysContent.askedTitle} className="flex flex-col gap-3">
      <h2 className="text-c18 font-inter-700 text-c0f172a">
        {groupDaysContent.askedTitle} <span className="tabular-nums text-c5b6b80">{asked.length}</span>
      </h2>
      <FormError message={visitAt ? "" : error || refused} />
      <ul aria-label={groupDaysContent.askedTitle} className={LIST}>
        {asked.map((person) => (
          <li key={person.buyer.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <Who person={person} showRep={showRep}>
              <span className="tabular-nums">{groupDaysContent.askedOn(formatInZone(person.askedAt!, day.timezone, locale))}</span>
            </Who>
            <span className="grid shrink-0 grid-cols-2 gap-2">
              <Button className="px-4" isLoading={isLoading && adding?.id === person.buyer.id} aria-label={groupDaysContent.saidYesFor(person.buyer.name)} onClick={() => saidYes(person.buyer)}>
                {groupDaysContent.saidYes}
              </Button>
              {!day.stillToClose && (
                <Button variant={ButtonVariant.Secondary} className="px-4" aria-label={groupDaysContent.askAgainFor(person.buyer.name)} onClick={() => onMessage(person.buyer)}>
                  {groupDaysContent.askAgain}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <Sheet title={adding?.name ?? ""} open={Boolean(visitAt)} onClose={() => setVisitAt(null)}>
        {visitAt && adding && (
          <>
            <p className="text-c16 text-c334155">{groupDaysContent.visitOn(formatInZone(visitAt, day.timezone, locale))}</p>
            <Select label={groupDaysContent.chooseVisit(adding.name)} value={choice} onChange={(event) => setChoice(event.target.value as EarlierVisit)} options={Object.values(EarlierVisit).map((value) => ({ value, label: EARLIER_VISIT_LABELS[value] }))} />
            <FormError message={error} />
            <Button isLoading={isLoading} onClick={() => saidYes(adding, choice)}>
              {groupDaysContent.saveChoice}
            </Button>
          </>
        )}
      </Sheet>
    </section>
  );
}
