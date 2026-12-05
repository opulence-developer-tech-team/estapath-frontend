"use client";

import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { LOST_REASON_LABELS, STAGE_LABELS, SWITCH_LABELS, buyersContent, timelineContent } from "@/resources/buyers";
import { RootState } from "@/store/redux";
import { BuyerTimelineProps, TimelineEntry, TimelinePage } from "@/types/buyer";
import { formatInZone } from "@/utils/format";
import { BuyerStage, ButtonVariant, HttpMethod, LostReason, SystemEventType, TimelineKind } from "@/utils/enum";

// What happened, in words.
const describe = (entry: TimelineEntry): string[] => {
  const data = entry.data ?? {};
  const stage = (value: unknown) => STAGE_LABELS[value as BuyerStage] ?? String(value);
  if (entry.kind === TimelineKind.InternalNote) return [entry.body ?? ""];
  switch (entry.eventType) {
    case SystemEventType.BuyerCreated:
      return [timelineContent.buyerCreated(stage(data.stage))];
    case SystemEventType.StageChanged:
      return [
        timelineContent.stageChanged(stage(data.from), stage(data.to)),
        ...(data.lostReason ? [timelineContent.lostBecause(LOST_REASON_LABELS[data.lostReason as LostReason])] : []),
      ];
    case SystemEventType.Assigned:
      return [
        data.toUserName ? timelineContent.assignedTo(String(data.toUserName)) : timelineContent.unassigned,
        ...(data.fromUserName ? [timelineContent.was(String(data.fromUserName))] : []),
      ];
    case SystemEventType.SwitchChanged:
      return [timelineContent.switchChanged(SWITCH_LABELS[String(data.switch)] ?? String(data.switch), Boolean(data.on))];
    case SystemEventType.NoteHidden:
      return [timelineContent.noteHidden];
    default:
      return [String(entry.eventType ?? entry.kind)];
  }
};

// The buyer's timeline, newest first, a page at a time.
export default function BuyerTimeline({ buyerId, version }: BuyerTimelineProps) {
  const organization = useSelector((state: RootState) => state.auth.organization);
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [entries, setEntries] = useState<TimelineEntry[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const load = useCallback(
    (cursor?: string) =>
      sendHttpRequest({
        requestConfig: { url: `${buyerApi(buyerId)}/timeline`, method: HttpMethod.Get, params: cursor ? { cursor } : undefined },
        successRes: (res) => {
          const page = res.data.data as TimelinePage;
          setEntries((current) => (cursor && current ? [...current, ...page.events] : page.events));
          setNextCursor(page.nextCursor);
        },
      }),
    [sendHttpRequest, buyerId]
  );

  useEffect(() => {
    load();
  }, [load, version]);

  return (
    <BuyerCard id="buyer-timeline" title={buyersContent.timelineTitle}>
      <FormError message={error} />
      {!entries && !error && <LoadingState message={buyersContent.loadingBuyer} />}
      {entries && entries.length === 0 && <EmptyState message={buyersContent.timelineEmpty} />}
      {entries && entries.length > 0 && (
        <ol aria-label={buyersContent.timelineTitle} className="flex flex-col divide-y divide-ce7ece9">
          {entries.map((entry) => {
            const [headline, ...more] = describe(entry);
            return (
              <li key={entry.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <span className="text-c16 text-c13201b whitespace-pre-line">{headline}</span>
                {more.map((line) => (
                  <span key={line} className="text-c14 text-c33413b">
                    {line}
                  </span>
                ))}
                <span className="text-c14 tabular-nums text-c55625c">
                  {entry.actorName ?? timelineContent.system} · {formatInZone(entry.occurredAt, organization?.timezone, organization?.locale)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {nextCursor && (
        <Button variant={ButtonVariant.Secondary} className="self-start" isLoading={isLoading} onClick={() => load(nextCursor)}>
          {buyersContent.timelineMore}
        </Button>
      )}
    </BuyerCard>
  );
}
