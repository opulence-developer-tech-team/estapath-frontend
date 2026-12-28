"use client";

import { useCallback, useEffect, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import ImportRowCard from "@/components/imports/ImportRowCard";
import PlanChoices from "@/components/imports/PlanChoices";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { IMPORT_ROWS_PAGE, importActionApi } from "@/constants/import";
import { CONFIDENCE_SECTIONS, ISSUE_LABELS, importsContent } from "@/resources/imports";
import { ImportPartProps, ImportRow, PublicImport } from "@/types/import";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { BulkRowAction, ImportConfidence, ImportIssue, ImportRowDecision } from "@/utils/importEnum";

// Issues a whole group of rows can be skipped for at once (09 §5).
const SKIPPABLE = [ImportIssue.DuplicatePayment, ImportIssue.NeedsPerson, ImportIssue.UnreadableAmount, ImportIssue.LowConfidence, ImportIssue.NotARecord];

// Low first (open), then Check (open), then Ready (collapsed). Each change
// to a row comes back with the batch; sections read their rows again when
// the batch's revision moves (a row may change section).
export default function ReviewStep({ batch, onChange }: ImportPartProps) {
  const bulk = useHttp();
  const check = useHttp();

  // The tick moves at once (a review choice, not money); a refusal puts it back.
  const [verifyShown, setVerifyShown] = useState<boolean | null>(null);
  // Row choices still being saved: the totals wait for them, or they would
  // check the rows as they were before the change.
  const [saving, setSaving] = useState(0);
  const onBusy = useCallback((busy: boolean) => setSaving((count) => Math.max(0, count + (busy ? 1 : -1))), []);

  const act = (action: BulkRowAction, issue?: ImportIssue) =>
    bulk
      .sendHttpRequest({
        requestConfig: { url: importActionApi(batch.id, "rows/bulk"), method: HttpMethod.Post, body: { action, ...(issue && { issue }) } },
        successRes: (res) => onChange(res.data.data.batch as PublicImport),
      })
      .finally(() => setVerifyShown(null));

  const toggleVerified = (checked: boolean) => {
    setVerifyShown(checked);
    void act(checked ? BulkRowAction.VerifyAll : BulkRowAction.UnverifyAll);
  };

  const checkTotals = () =>
    check.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "dry-run"), method: HttpMethod.Post },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });

  const { counts } = batch;
  const blocked = counts.blocking > 0 || batch.plansNeeded.length > 0;
  return (
    <section aria-labelledby="review-title" className="flex flex-col gap-4">
      <h2 id="review-title" className="text-title-l font-inter-700 text-c0f172a">
        {importsContent.reviewTitle}
      </h2>
      <p className="text-c16 text-c334155">{importsContent.reviewCounts(counts)}</p>
      <PlanChoices batch={batch} onChange={onChange} />
      <FormError message={bulk.error} />
      <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
        <label className="flex min-h-11 items-start gap-3 text-c16 text-c0f172a">
          <input
            type="checkbox"
            checked={verifyShown ?? counts.verified > 0}
            disabled={bulk.isLoading}
            onChange={(event) => toggleVerified(event.target.checked)}
            className="mt-1 size-5 accent-c1a5c48"
            aria-describedby="verify-all-hint"
          />
          <span className="flex flex-col gap-1">
            <span className="font-inter-600">{importsContent.verifyAll}</span>
            <span id="verify-all-hint" className="text-c14 text-c5b6b80">
              {importsContent.verifyAllHint}
            </span>
          </span>
        </label>
        {counts.high > 0 && (
          <Button type="button" variant={ButtonVariant.Secondary} onClick={() => act(BulkRowAction.AcceptHigh)} isLoading={bulk.isLoading} className="self-start">
            {importsContent.acceptHigh}
          </Button>
        )}
      </div>
      {[ImportConfidence.Low, ImportConfidence.Check, ImportConfidence.High].map((confidence) => (
        <RowSection key={confidence} batch={batch} confidence={confidence} count={counts[confidence]} onChange={onChange} onSkip={(issue) => act(BulkRowAction.SkipIssue, issue)} busy={bulk.isLoading} onBusy={onBusy} />
      ))}
      <FormError message={check.error} />
      {blocked && <p className="text-c14 text-cb42318">{importsContent.fixFirst(counts.blocking)}</p>}
      <Button type="button" onClick={checkTotals} isLoading={check.isLoading || bulk.isLoading || saving > 0} disabled={counts.toImport === 0} className="self-start">
        {importsContent.checkTotals}
      </Button>
    </section>
  );
}

interface SectionProps {
  batch: PublicImport;
  confidence: ImportConfidence;
  count: number;
  busy: boolean;
  onChange: (batch: PublicImport) => void;
  onSkip: (issue: ImportIssue) => void;
  onBusy: (busy: boolean) => void;
}

function RowSection({ batch, confidence, count, busy, onChange, onSkip, onBusy }: SectionProps) {
  const { market } = useMarket();
  const { sendHttpRequest, error } = useHttp();
  const [open, setOpen] = useState(confidence !== ImportConfidence.High);
  const [limit, setLimit] = useState(IMPORT_ROWS_PAGE);
  const [loaded, setLoaded] = useState<{ revision: number; rows: ImportRow[]; total: number } | null>(null);

  const load = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: importActionApi(batch.id, "rows"), method: HttpMethod.Get, params: { confidence, limit: Math.min(limit, 200) } },
        successRes: (res) => setLoaded({ revision: batch.revision, ...(res.data.data as { rows: ImportRow[]; total: number }) }),
      }),
    [sendHttpRequest, batch.id, batch.revision, confidence, limit]
  );

  useEffect(() => {
    if (open && count > 0) load();
  }, [open, count, load]);

  const { title, description } = CONFIDENCE_SECTIONS[confidence];
  const rows = loaded?.rows ?? [];
  const issues = SKIPPABLE.filter((issue) => rows.some((row) => row.decision === ImportRowDecision.Import && row.issues.some((found) => found.issue === issue)));
  const saved = (row: ImportRow, next: PublicImport) => {
    setLoaded((was) => (was ? { ...was, rows: was.rows.map((one) => (one.id === row.id ? row : one)) } : was));
    onChange(next);
  };

  return (
    <section aria-labelledby={`rows-${confidence}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={`rows-${confidence}`} className="text-c18 font-inter-700 text-c0f172a">
          {title} ({count.toLocaleString("en")})
        </h3>
        {count > 0 && (
          <button type="button" onClick={() => setOpen((was) => !was)} aria-expanded={open} className="min-h-11 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {open ? importsContent.hideSection : importsContent.showSection(count)}
          </button>
        )}
      </div>
      <p className="text-c14 text-c5b6b80">{count === 0 ? importsContent.noRows : description}</p>
      {open && count > 0 && (
        <>
          <FormError message={error} />
          {issues.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {issues.map((issue) => (
                <Button key={issue} type="button" variant={ButtonVariant.Secondary} onClick={() => onSkip(issue)} isLoading={busy}>
                  {importsContent.skipIssue(ISSUE_LABELS[issue])}
                </Button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-2">
            {rows.map((row) => (
              <ImportRowCard key={row.id} batch={batch} row={row} locale={market?.locale} onSaved={saved} onBusy={onBusy} />
            ))}
          </div>
          {loaded && loaded.total > rows.length && (
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setLimit((was) => was + IMPORT_ROWS_PAGE)} className="self-start">
              {importsContent.moreRows}
            </Button>
          )}
        </>
      )}
    </section>
  );
}
