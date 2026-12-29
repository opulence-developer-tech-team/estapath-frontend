"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import LockedRecordSheet from "@/components/removals/LockedRecordSheet";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { ROUTES } from "@/constants/auth";
import { REMOVAL_API, REMOVED_BUYER_KEY, removeDetailsPage } from "@/constants/removal";
import { removalsContent } from "@/resources/removals";
import { removalsCardContent } from "@/resources/removalsCard";
import { RootState } from "@/store/redux";
import { BuyerRemoval, HiddenBuyer, HiddenPage, RemovalPage } from "@/types/removal";
import { formatDateInZone } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

const LINK = "inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4";
const LIST = "divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card";

// /settings/removed-buyers (18 §E1, §E3): whose details were removed and how
// far that is, never a name; and buyers who are only hidden, whose details
// can be removed from here. ?buyer= shows one, from a sale that is owed again.
export default function RemovedBuyers() {
  const buyerId = useSearchParams().get(REMOVED_BUYER_KEY) ?? undefined;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const removedRead = useHttp();
  const hiddenRead = useHttp();
  const [removed, setRemoved] = useState<RemovalPage | null>(null);
  const [hidden, setHidden] = useState<HiddenPage | null>(null);
  const [opening, setOpening] = useState<BuyerRemoval | null>(null);
  const day = (value: string) => formatDateInZone(value, organization?.timezone ?? "UTC", organization?.locale);

  const { sendHttpRequest: readRemoved } = removedRead;
  const { sendHttpRequest: readHidden } = hiddenRead;
  const loadRemoved = useCallback(
    (cursor?: string) =>
      readRemoved({
        requestConfig: { url: REMOVAL_API.REMOVALS, method: HttpMethod.Get, params: { ...(cursor && { cursor }), ...(buyerId && { buyerId }) } },
        successRes: (res) => {
          const page = res.data.data as RemovalPage;
          setRemoved((was) => ({ ...page, removals: [...(cursor && was ? was.removals : []), ...page.removals] }));
        },
      }),
    [readRemoved, buyerId]
  );
  const loadHidden = useCallback(
    (cursor?: string) =>
      readHidden({
        requestConfig: { url: REMOVAL_API.HIDDEN, method: HttpMethod.Get, ...(cursor && { params: { cursor } }) },
        successRes: (res) => {
          const page = res.data.data as HiddenPage;
          setHidden((was) => ({ ...page, buyers: [...(cursor && was ? was.buyers : []), ...page.buyers] }));
        },
      }),
    [readHidden]
  );
  useEffect(() => void loadRemoved(), [loadRemoved]);
  useEffect(() => {
    if (!buyerId) void loadHidden();
  }, [loadHidden, buyerId]);

  const progress = (row: BuyerRemoval) => (row.finishedAt ? removalsContent.finished : row.sharedUntil ? removalsContent.waitsForFile(day(row.sharedUntil)) : removalsContent.working);

  return (
    <div data-ui-m>
      <PageHeader title={removalsContent.settingsTitle} description={removalsContent.settingsDescription} />
      <div className="flex flex-col gap-8">
        <section aria-labelledby="removed-heading" className="flex flex-col gap-3">
          <h2 id="removed-heading" className="text-c18 font-inter-700 text-c0f172a">
            {removalsContent.removedTitle}
          </h2>
          <FormError message={removedRead.error} />
          {!removed && !removedRead.error && <LoadingState message={removalsContent.loadingList} />}
          {removed && removed.removals.length === 0 && <EmptyState message={buyerId ? removalsContent.notFound : removalsContent.removedEmpty} />}
          {removed && removed.removals.length > 0 && (
            <ul aria-label={removalsContent.removedTitle} className={LIST}>
              {removed.removals.map((row) => (
                <li key={row.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-c16 font-inter-600 tabular-nums text-c0f172a">
                      {removalsContent.row(day(row.requestedAt))}
                      {row.requestedBy && ` ${removalsContent.by(row.requestedBy)}`}
                    </p>
                    <p className="text-c14 wrap-break-word text-c334155">{row.plots.length ? removalsContent.plots(row.plots) : removalsContent.neverBought}</p>
                    <p className="text-c14 tabular-nums text-c5b6b80">
                      {progress(row)} · {row.lockedUntil ? removalsContent.lockedUntil(day(row.lockedUntil)) : removalsContent.noRecord}
                    </p>
                  </div>
                  {row.lockedUntil && (
                    <Button variant={ButtonVariant.Secondary} className="shrink-0" aria-label={removalsContent.openRecordFor(day(row.requestedAt))} onClick={() => setOpening(row)}>
                      {removalsContent.openRecord}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {removed?.nextCursor && (
            <Button variant={ButtonVariant.Secondary} className="sm:self-start" isLoading={removedRead.isLoading} onClick={() => void loadRemoved(removed.nextCursor!)}>
              {removalsContent.showMore}
            </Button>
          )}
          {buyerId && (
            <Link href={ROUTES.SETTINGS_REMOVED_BUYERS} className={`self-start ${LINK}`}>
              {removalsContent.showAll}
            </Link>
          )}
        </section>

        {!buyerId && (
          <section aria-labelledby="hidden-heading" className="flex flex-col gap-3">
            <h2 id="hidden-heading" className="text-c18 font-inter-700 text-c0f172a">
              {removalsContent.hiddenTitle}
            </h2>
            <p className="text-c14 text-c5b6b80">{removalsContent.hiddenHint}</p>
            <FormError message={hiddenRead.error} />
            {!hidden && !hiddenRead.error && <LoadingState message={removalsContent.loadingList} />}
            {hidden && hidden.buyers.length === 0 && <EmptyState message={removalsContent.hiddenEmpty} />}
            {hidden && hidden.buyers.length > 0 && (
              <ul aria-label={removalsContent.hiddenTitle} className={LIST}>
                {hidden.buyers.map((buyer: HiddenBuyer) => (
                  <li key={buyer.id} className="flex flex-col p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
                    <div className="min-w-0">
                      <p className="text-c16 font-inter-600 wrap-break-word text-c0f172a">{buyer.name}</p>
                      <p className="text-c14 tabular-nums text-c5b6b80">{removalsContent.hiddenOn(day(buyer.hiddenAt))}</p>
                    </div>
                    <Link href={removeDetailsPage(buyer.id)} aria-label={removalsContent.removeFor(buyer.name)} className={`shrink-0 self-start ${LINK}`}>
                      {removalsCardContent.forGood}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {hidden?.nextCursor && (
              <Button variant={ButtonVariant.Secondary} className="sm:self-start" isLoading={hiddenRead.isLoading} onClick={() => void loadHidden(hidden.nextCursor!)}>
                {removalsContent.showMore}
              </Button>
            )}
          </section>
        )}
      </div>
      <LockedRecordSheet key={opening?.id ?? "none"} removal={opening} day={day} onClose={() => setOpening(null)} />
    </div>
  );
}
