"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { IMPORT_API, importPage, newImportPage } from "@/constants/import";
import { IMPORT_STATUS_LABELS, IMPORT_STATUS_TONES, importsContent } from "@/resources/imports";
import { ImportSummary } from "@/types/import";
import { formatDateTime } from "@/utils/format";
import { HttpMethod, LoadingShape } from "@/utils/enum";
import { ImportSourceKind } from "@/utils/importEnum";

// /imports: the organisation's imports, newest first (Owner/Admin, D10).
export default function ImportsHome() {
  const { sendHttpRequest, error } = useHttp();
  const [imports, setImports] = useState<ImportSummary[] | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: IMPORT_API.IMPORTS, method: HttpMethod.Get },
      successRes: (res) => setImports(res.data.data.imports as ImportSummary[]),
    });
  }, [sendHttpRequest]);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={importsContent.title} description={importsContent.description} />
        <ButtonLink href={newImportPage()} className="sm:shrink-0">
          {importsContent.newImport}
        </ButtonLink>
      </div>
      {!imports ? (
        error ? (
          <FormError message={error} />
        ) : (
          <LoadingState message={importsContent.loadingList} shape={LoadingShape.List} />
        )
      ) : imports.length === 0 ? (
        <EmptyState message={importsContent.empty} />
      ) : (
        <ul aria-label={importsContent.listLabel} className="flex flex-col gap-2">
          {imports.map((item) => (
            <li key={item.id}>
              <Link
                href={importPage(item.id)}
                className="flex min-h-11 flex-col gap-1 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card hover:border-c1a5c48 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="flex flex-col gap-0.5">
                  <span className="text-c16 font-inter-600 text-c0f172a">
                    {item.code} · {item.kind === ImportSourceKind.Photo ? importsContent.pages(item.pages) : item.name}
                  </span>
                  <span className="text-c14 text-c5b6b80">
                    {item.estate.name} · {importsContent.rowsLine(item.counts.rows, item.counts.toImport)} ·{" "}
                    {item.importedAt ? importsContent.importedOn(formatDateTime(item.importedAt)) : importsContent.startedOn(formatDateTime(item.createdAt))}
                  </span>
                </span>
                <StatusBadge label={IMPORT_STATUS_LABELS[item.status]} tone={IMPORT_STATUS_TONES[item.status]} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
