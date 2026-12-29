"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import axios from "@/lib/axios";
import { ROUTES } from "@/constants/auth";
import { importActionApi } from "@/constants/import";
import { formatUsd } from "@/resources/ai";
import { importsContent } from "@/resources/imports";
import { ImportPartProps, ImportUndoCheck, PublicImport } from "@/types/import";
import { formText } from "@/utils/auth";
import { formatDateTime } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { ImportBatchStatus } from "@/utils/importEnum";

// Done (09 §4 step 8): what was created, the AI cost, the rows not imported,
// and Undo with its limits (§8, D6). Also the undone and stopped states.
export default function DoneStep({ batch, onChange }: ImportPartProps) {
  if (batch.status === ImportBatchStatus.Undone) {
    return (
      <Outcome title={importsContent.undoneTitle}>
        <p className="text-c16 text-c0f172a">{importsContent.undoneLine(batch.undoneBy?.name ?? "", batch.undoneAt ? formatDateTime(batch.undoneAt) : "", batch.undoReason ?? "")}</p>
        <Facts batch={batch} />
      </Outcome>
    );
  }
  if (batch.status === ImportBatchStatus.Failed) return <Stopped batch={batch} onChange={onChange} />;
  return (
    <>
      <Outcome title={importsContent.doneTitle}>
        {batch.result && <p className="text-c16 text-c0f172a">{importsContent.doneLine(batch.result)}</p>}
        {batch.confirmedBy && batch.confirmedAt && <p className="text-c14 text-c5b6b80">{importsContent.confirmedBy(batch.confirmedBy.name, formatDateTime(batch.confirmedAt))}</p>}
        <Facts batch={batch} />
        <Link href={ROUTES.BUYERS} className="inline-flex min-h-11 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {importsContent.buyersLink}
        </Link>
      </Outcome>
      <Undo batch={batch} onChange={onChange} />
    </>
  );
}

function Outcome({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby="outcome-title" className="mb-4 flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 id="outcome-title" className="text-title-l font-inter-700 text-c0f172a">
        {title}
      </h2>
      {children}
    </section>
  );
}

// The AI cost and the rows that weren't imported (as CSV, fetched with the session).
function Facts({ batch }: { batch: PublicImport }) {
  const [failed, setFailed] = useState(false);
  const download = async () => {
    setFailed(false);
    try {
      const res = await axios.get<Blob>(`/api/v1${importActionApi(batch.id, "errors")}`, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${batch.code}-not-imported.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setFailed(true);
    }
  };
  return (
    <>
      <p className="text-c14 text-c5b6b80">{batch.aiRuns ? importsContent.aiCost(batch.aiRuns, formatUsd(batch.aiCostMicroUsd, true)) : importsContent.noAi}</p>
      {batch.counts.skipped > 0 && (
        <button type="button" onClick={() => void download()} className="min-h-11 self-start text-left text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {importsContent.errorsCsv}
        </button>
      )}
      {failed && <FormError message={importsContent.downloadFailed} />}
    </>
  );
}

function Undo({ batch, onChange }: ImportPartProps) {
  const checkHttp = useHttp();
  const undoHttp = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [check, setCheck] = useState<ImportUndoCheck | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (batch.status !== ImportBatchStatus.Done) return;
    checkHttp.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "undo"), method: HttpMethod.Get },
      successRes: (res) => setCheck(res.data.data as ImportUndoCheck),
    });
  }, [checkHttp.sendHttpRequest, batch.id, batch.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (batch.status !== ImportBatchStatus.Done) return null;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = formText(new FormData(event.currentTarget), "reason");
    if (reason.length < 3) return setProblem(importsContent.undoReason);
    setProblem(null);
    const body = { reason };
    undoHttp.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "undo"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });
  };

  return (
    <section aria-labelledby="undo-title" className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
      <h2 id="undo-title" className="text-c18 font-inter-700 text-c0f172a">
        {importsContent.undoTitle}
      </h2>
      {batch.undoUntil && <p className="text-c14 text-c334155">{importsContent.undoUntil(formatDateTime(batch.undoUntil))}</p>}
      {batch.notice && <p className="text-c14 text-c7a4a04">{batch.notice}</p>}
      <FormError message={checkHttp.error} />
      {!check ? (
        !checkHttp.error && <p className="text-c14 text-c5b6b80">{importsContent.undoChecking}</p>
      ) : check.canUndo ? (
        <form onSubmit={submit} aria-label={importsContent.undoTitle} className="flex flex-col gap-3" noValidate>
          <FormError message={problem ?? undoHttp.error} />
          <TextArea label={importsContent.undoReason} name="reason" rows={2} maxLength={200} required />
          <Button type="submit" variant={ButtonVariant.Danger} isLoading={undoHttp.isLoading} className="self-start">
            {importsContent.undo}
          </Button>
        </form>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-c14 font-inter-600 text-c0f172a">{importsContent.undoBlocked}</p>
          <ul className="list-disc pl-5">
            {check.blockers.map((blocker) => (
              <li key={blocker.block} className="text-c14 text-c334155">
                {blocker.message}
              </li>
            ))}
          </ul>
          <p className="text-c14 text-c5b6b80">{importsContent.undoBlockedHint}</p>
        </div>
      )}
    </section>
  );
}

// The import stopped part-way: the reason, and Try again for the rest (a
// fresh key: the earlier confirm's answer must not be replayed).
function Stopped({ batch, onChange }: ImportPartProps) {
  const retry = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const submit = () => {
    const body = { revision: batch.revision };
    retry.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "confirm"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });
  };
  return (
    <Outcome title={importsContent.failedTitle}>
      {batch.notice && <p className="text-c16 text-c0f172a">{batch.notice}</p>}
      <FormError message={retry.error} />
      <Button type="button" onClick={submit} isLoading={retry.isLoading} className="self-start">
        {importsContent.tryAgain}
      </Button>
    </Outcome>
  );
}
