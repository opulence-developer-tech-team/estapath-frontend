"use client";

import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { activityContent, actorLabel, describeEvent } from "@/resources/activity";
import { RootState } from "@/store/redux";
import { ActivityLogProps } from "@/types/activity";
import { AuditEventPage } from "@/types/user";
import { formatDateTime } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

const PAGE_SIZE = 25;

// An audit log, newest first: a type filter and Newer/Older pages. The API
// pages with a cursor, so the cursors of the pages already seen are kept to
// go back.
export default function ActivityLog({ kind, url, title, description, filters }: ActivityLogProps) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  // Amounts read as they do on every other screen: "₦", whatever the phone's language.
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const [entity, setEntity] = useState("");
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  // The answer, with the filter and page it answers.
  const [answer, setAnswer] = useState<{ key: string; page: AuditEventPage } | null>(null);
  const cursor = cursors[cursors.length - 1];
  const key = `${entity}|${cursor ?? ""}`;
  // Only an answer for the filter and page chosen now is shown. Until it
  // comes, Loading: the previous list (and its Older, with that list's
  // cursor) would otherwise stay up under the new filter (6 December 2026).
  const page = answer?.key === key ? answer.page : null;
  // Only the latest request's answer is shown: a filter or page left behind
  // on a slow connection can answer after the one chosen now (P3-S7).
  const latest = useRef(0);

  useEffect(() => {
    const request = ++latest.current;
    const requested = `${entity}|${cursor ?? ""}`;
    sendHttpRequest({
      requestConfig: {
        url,
        method: HttpMethod.Get,
        params: { limit: PAGE_SIZE, ...(entity && { entity }), ...(cursor && { cursor }) },
      },
      successRes: (res) => {
        if (request === latest.current) setAnswer({ key: requested, page: res.data.data as AuditEventPage });
      },
    });
  }, [sendHttpRequest, url, entity, cursor]);

  const changeFilter = (value: string) => {
    setEntity(value);
    setCursors([null]);
  };

  const events = page?.events ?? [];

  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="flex flex-col gap-4">
        <div className="sm:max-w-sm">
          <Select label={activityContent.filter} value={entity} onChange={(e) => changeFilter(e.target.value)} options={filters} />
        </div>
        <FormError message={error} />

        {!page && !error && <LoadingState message={activityContent.loading} />}
        {page && events.length === 0 && <EmptyState message={entity ? activityContent.emptyFiltered : activityContent.empty} />}

        {events.length > 0 && (
          <ol aria-label={title} aria-busy={isLoading} className="divide-y divide-cf1f5f9 rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 p-4 sm:px-6">
                <p className="text-c14 font-inter-500 wrap-break-word text-c0f172a">{describeEvent(event, kind, locale)}</p>
                <p className="text-c12 text-c5b6b80">
                  {actorLabel(event, kind)} · <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
                </p>
              </li>
            ))}
          </ol>
        )}

        {page && (cursors.length > 1 || page.nextCursor) && (
          <nav aria-label={`${title} pages`} className="flex items-center justify-between gap-3">
            <Button
              variant={ButtonVariant.Secondary}
              disabled={cursors.length === 1 || isLoading}
              onClick={() => setCursors((list) => list.slice(0, -1))}
            >
              {activityContent.newer}
            </Button>
            <span className="text-c14 text-c5b6b80 tabular-nums">{activityContent.pageNumber(cursors.length)}</span>
            <Button
              variant={ButtonVariant.Secondary}
              disabled={!page.nextCursor || isLoading}
              onClick={() => setCursors((list) => [...list, page.nextCursor])}
            >
              {activityContent.older}
            </Button>
          </nav>
        )}
      </div>
    </>
  );
}
