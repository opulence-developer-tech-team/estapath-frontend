"use client";

import { useEffect, useState } from "react";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import Sheet from "@/components/shared/Sheet";
import { firstHourApi } from "@/constants/platform";
import { useHttp } from "@/hooks/useHttp";
import { platformContent } from "@/resources/platform";
import { FirstHour, FirstHourSheetProps } from "@/types/user";
import { FirstHourMoment, HttpMethod, LoadingShape } from "@/utils/enum";
import { inOrder, timeBetween } from "@/utils/firstHour";
import { formatDateTime } from "@/utils/format";

const Row = ({ label, at, after, none }: { label: string; at: string | null; after?: string | false; none?: string }) => (
  <div className="flex items-baseline justify-between gap-4 py-3">
    <dt className="text-c16 font-inter-600 text-c0f172a">{label}</dt>
    <dd className="text-right text-c14 text-c334155 tabular-nums">
      {at ? <time dateTime={at}>{formatDateTime(at)}</time> : none}
      {after && <span className="block text-c5b6b80">{after}</span>}
    </dd>
  </div>
);

/** How long a new company took to its first payment: times only (19 §F2). */
export default function FirstHourSheet({ organization, onClose }: FirstHourSheetProps) {
  const { sendHttpRequest, error } = useHttp();
  const [hour, setHour] = useState<FirstHour | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: firstHourApi(organization.id), method: HttpMethod.Get },
      successRes: (res) => setHour((res.data.data as { firstHour: FirstHour }).firstHour),
    });
  }, [sendHttpRequest, organization.id]);

  const start = hour?.startedAt ?? null;
  const none = hour?.isOver ? platformContent.firstHourNever(hour.days) : platformContent.firstHourNotYet;
  const paidAt = hour?.moments.find(({ moment }) => moment === FirstHourMoment.Payment)?.at;
  // Payments brought in from a spreadsheet are shown only where there are some.
  const moments = hour ? inOrder(hour.moments).filter(({ moment, at }) => at || moment !== FirstHourMoment.ImportedPayment) : [];

  return (
    <Sheet title={platformContent.firstHourOf(organization.name)} open onClose={onClose}>
      <p className="text-c14 text-c5b6b80">{platformContent.firstHourHelp}</p>
      <FormError message={error} />
      {!hour && !error && <LoadingState message={platformContent.loading} shape={LoadingShape.Detail} />}
      {hour && (
        <>
          {start && paidAt && <p className="text-c18 font-inter-700 text-c0f172a">{platformContent.firstHourTotal(timeBetween(start, paidAt))}</p>}
          <dl className="divide-y divide-cf1f5f9 border-y border-cf1f5f9">
            <Row label={hour.madeByStaff ? platformContent.firstHourStart.madeByStaff : platformContent.firstHourStart.signedUp} at={hour.createdAt} />
            {hour.madeByStaff && <Row label={platformContent.firstHourStart.ownerJoined} at={start} none={none} />}
            {moments.map(({ moment, at }) => (
              <Row key={moment} label={platformContent.firstHourMoments[moment]} at={at} after={Boolean(start && at) && platformContent.firstHourAfter(timeBetween(start!, at!))} none={none} />
            ))}
          </dl>
          {!hour.madeByStaff && <p className="text-c14 text-c5b6b80">{platformContent.firstHourNote}</p>}
        </>
      )}
    </Sheet>
  );
}
