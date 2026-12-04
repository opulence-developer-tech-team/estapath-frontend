"use client";

import { useEffect, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { activityContent, actorLabel, describeEvent } from "@/resources/activity";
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
  const [entity, setEntity] = useState("");
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [page, setPage] = useState<AuditEventPage | null>(null);
  const cursor = cursors[cursors.length - 1];

  useEffect(() => {
    sendHttpRequest({
      requestConfig: {
        url,
        method: HttpMethod.Get,
        params: { limit: PAGE_SIZE, ...(entity && { entity }), ...(cursor && { cursor }) },
      },
      successRes: (res) => setPage(res.data.data as AuditEventPage),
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
        <div className="sm:max-w-xs">
          <Select label={activityContent.filter} value={entity} onChange={(e) => changeFilter(e.target.value)} options={filters} />
        </div>
        <FormError message={error} />

        {!page && isLoading && <p className="text-c14 text-c55625c">{activityContent.loading}</p>}
        {page && events.length === 0 && (
          <p className="rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card p-4 text-c14 text-c55625c">
            {entity ? activityContent.emptyFiltered : activityContent.empty}
          </p>
        )}

        {events.length > 0 && (
          <ol aria-label={title} aria-busy={isLoading} className="divide-y divide-ce7ece9 rounded-c16 border border-cd5ddd9 bg-cffffff shadow-card">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 p-4">
                <p className="text-c14 font-inter-500 break-words text-c13201b">{describeEvent(event, kind)}</p>
                <p className="text-c12 text-c55625c">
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
            <span className="text-c14 text-c55625c">{activityContent.pageNumber(cursors.length)}</span>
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
