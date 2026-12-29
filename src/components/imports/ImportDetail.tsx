"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import DoneStep from "@/components/imports/DoneStep";
import ImportProgress from "@/components/imports/ImportProgress";
import ImportSteps from "@/components/imports/ImportSteps";
import MappingStep from "@/components/imports/MappingStep";
import ReviewStep from "@/components/imports/ReviewStep";
import TotalsStep from "@/components/imports/TotalsStep";
import { useHttp } from "@/hooks/useHttp";
import { useImport } from "@/hooks/useImport";
import { ROUTES } from "@/constants/auth";
import { importActionApi } from "@/constants/import";
import { IMPORT_STATUS_LABELS, IMPORT_STATUS_TONES, importsContent } from "@/resources/imports";
import { PublicImport } from "@/types/import";
import { ButtonVariant, HttpMethod, LoadingShape } from "@/utils/enum";
import { ImportBatchStatus, ImportJobKind, ImportStep } from "@/utils/importEnum";

// Before Confirm a person can still abandon the import (nothing else was saved).
const OPEN = [ImportBatchStatus.Uploaded, ImportBatchStatus.Mapping, ImportBatchStatus.Review, ImportBatchStatus.DryRun];
const FINISHED = [ImportBatchStatus.Done, ImportBatchStatus.Undone, ImportBatchStatus.Failed, ImportBatchStatus.Undoing, ImportBatchStatus.Importing, ImportBatchStatus.Confirmed];

const stepOf = (batch: PublicImport): ImportStep => {
  if (FINISHED.includes(batch.status)) return ImportStep.Confirm;
  if (batch.status === ImportBatchStatus.DryRun || batch.working?.kind === ImportJobKind.DryRun) return ImportStep.Totals;
  if (batch.status === ImportBatchStatus.Review || batch.working?.kind === ImportJobKind.Convert) return ImportStep.Review;
  if (batch.status === ImportBatchStatus.Mapping) return ImportStep.Map;
  return ImportStep.Upload;
};

// /imports/[id]: one import through its steps (09 §4). While Estapath works
// the page shows the progress line and reads the import again until done.
export default function ImportDetail() {
  const router = useRouter();
  const { batch, setBatch, refresh, error, reconnecting } = useImport();
  const abandon = useHttp();
  const read = useHttp();
  // From the totals back to the rows (changing a row makes the totals stale).
  const [reviewing, setReviewing] = useState(false);

  if (!batch) return error ? <FormError message={error} /> : <LoadingState message={importsContent.loading} shape={LoadingShape.Detail} />;
  const step = stepOf(batch);
  const change = (next: PublicImport) => {
    setReviewing(false);
    setBatch(next);
  };

  const readPages = () =>
    read.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "read"), method: HttpMethod.Post, body: { acceptCost: true } },
      successRes: (res) => setBatch(res.data.data.batch as PublicImport),
    });
  const giveUp = () =>
    abandon.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "abandon"), method: HttpMethod.Post },
      successRes: () => router.push(ROUTES.IMPORTS),
      // It may have been abandoned: read it again (the status shows which).
      onTimeout: () => void refresh(),
    });

  const idle = !batch.working;
  const title = `${batch.code} · ${batch.estate.name}`;
  return (
    <>
      <Link href={ROUTES.IMPORTS} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {importsContent.back}
      </Link>
      <ImportSteps current={step} />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={title} description={batch.files.map((file) => file.name).join(", ")} />
        <StatusBadge label={IMPORT_STATUS_LABELS[batch.status]} tone={IMPORT_STATUS_TONES[batch.status]} />
      </div>
      <ImportProgress batch={batch} />
      {reconnecting && (
        <p role="status" className="mb-4 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4 text-c14 text-c334155">
          {importsContent.reconnecting}
        </p>
      )}
      {batch.notice && idle && !FINISHED.includes(batch.status) && (
        <p role="status" className="mb-4 rounded-c12 border border-cf3d58a bg-cfff6df p-4 text-c14 text-c7a4a04">
          {batch.notice}
        </p>
      )}
      {batch.status === ImportBatchStatus.Abandoned && <p className="text-c16 text-c334155">{importsContent.abandoned}</p>}
      {idle && batch.status === ImportBatchStatus.Uploaded && (
        <div className="flex flex-col gap-2">
          <FormError message={read.error} />
          <Button type="button" onClick={readPages} isLoading={read.isLoading} className="self-start">
            {importsContent.readPages}
          </Button>
        </div>
      )}
      {idle && batch.status === ImportBatchStatus.Mapping && <MappingStep key={batch.revision} batch={batch} onChange={change} />}
      {idle && (batch.status === ImportBatchStatus.Review || (batch.status === ImportBatchStatus.DryRun && reviewing)) && <ReviewStep batch={batch} onChange={change} />}
      {idle && batch.status === ImportBatchStatus.DryRun && !reviewing && batch.dryRun && <TotalsStep batch={batch} onChange={change} onBack={() => setReviewing(true)} />}
      {idle && FINISHED.includes(batch.status) && <DoneStep batch={batch} onChange={change} />}
      {idle && OPEN.includes(batch.status) && (
        <div className="mt-8 flex flex-col gap-2 border-t border-ce2e8f0 pt-4">
          <FormError message={abandon.error} />
          <p className="text-c14 text-c5b6b80">{importsContent.abandonHint}</p>
          <Button type="button" variant={ButtonVariant.Secondary} onClick={giveUp} isLoading={abandon.isLoading} className="self-start">
            {importsContent.abandon}
          </Button>
        </div>
      )}
    </>
  );
}
