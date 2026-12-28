"use client";

import { SubmitEvent, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import StatusBadge from "@/components/shared/StatusBadge";
import ImportCrop from "@/components/imports/ImportCrop";
import { useHttp } from "@/hooks/useHttp";
import { usePhoneExample } from "@/hooks/usePhoneExample";
import { importRowApi } from "@/constants/import";
import { placeholders } from "@/resources/placeholders";
import { CONFIDENCE_LABELS, CONFIDENCE_TONES, IMPORT_FIELD_LABELS, ISSUE_LABELS, SKIP_REASON_LABELS, SOURCE_LABELS, importsContent } from "@/resources/imports";
import { ImportRow, PublicImport } from "@/types/import";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney, fromMinorUnits } from "@/utils/money";
import { BadgeTone, ButtonVariant, HttpMethod } from "@/utils/enum";
import { ImportField, ImportRowDecision, ImportSkipReason, ImportValueSource } from "@/utils/importEnum";

// The fields a person can type, in the order a ledger has them.
const EDITABLE = [
  ImportField.BuyerName,
  ImportField.Phone,
  ImportField.Unit,
  ImportField.Price,
  ImportField.Plan,
  ImportField.SaleDate,
  ImportField.PaymentDate,
  ImportField.Amount,
  ImportField.Reference,
  ImportField.Notes,
];

interface Props {
  batch: PublicImport;
  row: ImportRow;
  locale?: string;
  // Both copies the API returns after a change.
  onSaved: (row: ImportRow, batch: PublicImport) => void;
  // Told while a change is being saved (the totals wait for it).
  onBusy?: (busy: boolean) => void;
}

// One row of the file: what it says, what Estapath read, what is wrong,
// and whether it will be imported. AI-read values show the text they came
// from; photo rows show the line of the page.
// What to type in each field when correcting a row.
const examples = (phoneExample?: string): Partial<Record<ImportField, string | undefined>> => ({
  [ImportField.BuyerName]: placeholders.fullName,
  [ImportField.Phone]: placeholders.phone(phoneExample),
  [ImportField.Unit]: placeholders.unitLabel,
  [ImportField.Price]: placeholders.price,
  [ImportField.Plan]: placeholders.planName,
  [ImportField.SaleDate]: placeholders.importDate,
  [ImportField.PaymentDate]: placeholders.importDate,
  [ImportField.Amount]: placeholders.amount,
  [ImportField.Reference]: placeholders.reference,
  [ImportField.Notes]: placeholders.importNotes,
});

export default function ImportRowCard({ batch, row, locale, onSaved, onBusy }: Props) {
  const save = useHttp();
  const example = examples(usePhoneExample());
  const [editing, setEditing] = useState(false);
  const values = row.values ?? {};
  const money = (minor?: number) => (minor === undefined ? undefined : formatMoney(minor, batch.currency, locale));
  const date = (value?: string) => (value ? formatCalendarDate(value, locale) : undefined);
  const summary = [values.buyerName, values.phoneE164, values.unitLabel, date(values.paymentDate ?? values.saleDate), money(values.amountMinor), values.planName, values.reference].filter(Boolean).join(" · ");
  const aiFields = row.fields.filter((field) => field.source === ImportValueSource.Reader || field.source === ImportValueSource.Photo);
  // Blank, totals and header rows aren't records: nothing to decide.
  const fixed = Boolean(row.skipReason && row.skipReason !== ImportSkipReason.Person && row.skipReason !== ImportSkipReason.Duplicate);

  // A decision or tick shows at once (a review choice, not money); the
  // row the API returns replaces it, and a refusal puts it back.
  const [shown, setShown] = useState<{ decision?: ImportRowDecision; verified?: boolean } | null>(null);
  const decision = shown?.decision ?? row.decision;
  const verified = shown?.verified ?? row.verified;

  const send = (body: { values?: Record<string, string>; decision?: ImportRowDecision; verified?: boolean }) => {
    if (!body.values) setShown({ decision: body.decision, verified: body.verified });
    onBusy?.(true);
    return save
      .sendHttpRequest({
        requestConfig: { url: importRowApi(batch.id, row.id), method: HttpMethod.Patch, body },
        successRes: (res) => {
          setEditing(false);
          onSaved(res.data.data.row as ImportRow, res.data.data.batch as PublicImport);
        },
      })
      .finally(() => {
        setShown(null);
        onBusy?.(false);
      });
  };

  const startText = (field: ImportField) => {
    const own = row.fields.find((one) => one.field === field);
    if (field === ImportField.Amount && values.amountMinor !== undefined) return fromMinorUnits(values.amountMinor, batch.currency);
    if (field === ImportField.Price && values.priceMinor !== undefined) return fromMinorUnits(values.priceMinor, batch.currency);
    if (field === ImportField.PaymentDate && values.paymentDate) return values.paymentDate;
    if (field === ImportField.SaleDate && values.saleDate) return values.saleDate;
    return own?.text ?? "";
  };

  const submitEdit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const changed = Object.fromEntries(EDITABLE.map((field) => [field, String(form.get(field) ?? "").trim()]).filter(([field, text]) => text !== startText(field as ImportField)));
    if (Object.keys(changed).length === 0) return setEditing(false);
    void send({ values: changed as Record<string, string>, decision: ImportRowDecision.Import });
  };

  return (
    <article aria-label={row.ref} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-c14 font-inter-600 text-c334155">
          {row.ref}
          {row.line !== undefined && ` · ${importsContent.fromLine(row.line)}`}
        </h4>
        {row.skipReason && !row.issues.length ? (
          <StatusBadge label={SKIP_REASON_LABELS[row.skipReason]} tone={BadgeTone.Neutral} />
        ) : (
          <StatusBadge label={CONFIDENCE_LABELS[row.confidence]} tone={CONFIDENCE_TONES[row.confidence]} />
        )}
      </header>
      {row.hasCrop && <ImportCrop batchId={batch.id} rowId={row.id} label={row.ref} />}
      <p className="text-c16 text-c0f172a">{summary || row.cells.map((cell) => cell.text).filter(Boolean).join(" · ")}</p>
      {values.notes && <p className="text-c14 text-c5b6b80">{values.notes}</p>}
      {row.inheritedFrom !== undefined && <p className="text-c14 text-c5b6b80">{importsContent.carried(row.inheritedFrom)}</p>}
      {row.issues.length > 0 && (
        <ul className="flex flex-col gap-1">
          {row.issues.map((issue, index) => (
            <li key={`${issue.issue}-${index}`} className={issue.blocking ? "text-c14 text-cb42318" : "text-c14 text-c7a4a04"}>
              {ISSUE_LABELS[issue.issue]}
              {issue.detail && `: ${issue.detail}`}
            </li>
          ))}
        </ul>
      )}
      {aiFields.length > 0 && (
        <dl className="flex flex-col gap-1 rounded-c10 bg-cf5f3ff p-3 text-c14 text-c5b21b6">
          {aiFields.map((field) => (
            <div key={field.field} className="flex flex-wrap gap-1">
              <dt className="font-inter-600">{IMPORT_FIELD_LABELS[field.field]}:</dt>
              <dd>
                {importsContent.source(field.text, SOURCE_LABELS[field.source])}
                {field.confidence !== undefined && ` (${importsContent.sure(Math.round(field.confidence * 100))})`}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {row.dryRunError && (
        <p className="text-c14 text-cb42318">
          {importsContent.dryRunError} {row.dryRunError}
        </p>
      )}
      <FormError message={save.error} />
      {editing ? (
        <form onSubmit={submitEdit} aria-label={importsContent.editTitle(row.ref)} className="flex flex-col gap-3" noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {EDITABLE.map((field) => (
              <Input key={field} label={IMPORT_FIELD_LABELS[field]} name={field} defaultValue={startText(field)} placeholder={example[field]} autoComplete="off" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button type="submit" isLoading={save.isLoading}>
              {importsContent.saveRow}
            </Button>
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setEditing(false)}>
              {importsContent.cancel}
            </Button>
          </div>
        </form>
      ) : (
        !fixed && (
          <div className="flex flex-wrap items-center gap-2">
            <fieldset className="flex gap-1" aria-label={row.ref}>
              {[ImportRowDecision.Import, ImportRowDecision.Skip].map((choice) => (
                <label key={choice} className="flex min-h-11 items-center gap-2 rounded-c10 border border-ce2e8f0 px-3 text-c14 text-c0f172a has-checked:border-c1a5c48 has-checked:bg-ce6f0ec">
                  <input
                    type="radio"
                    name={`decision-${row.id}`}
                    checked={decision === choice}
                    disabled={save.isLoading}
                    onChange={() => send({ decision: choice })}
                    className="size-4 accent-c1a5c48"
                  />
                  {choice === ImportRowDecision.Import ? importsContent.importRow : importsContent.skipRow}
                </label>
              ))}
            </fieldset>
            {values.amountMinor !== undefined && decision === ImportRowDecision.Import && (
              <label className="flex min-h-11 items-center gap-2 text-c14 text-c0f172a">
                <input type="checkbox" checked={verified} disabled={save.isLoading} onChange={(event) => send({ verified: event.target.checked })} className="size-4 accent-c1a5c48" />
                {importsContent.verified}
              </label>
            )}
            <Button type="button" variant={ButtonVariant.Secondary} onClick={() => setEditing(true)} className="sm:ml-auto">
              {importsContent.edit}
            </Button>
          </div>
        )
      )}
    </article>
  );
}
