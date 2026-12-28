"use client";

import { useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { importActionApi } from "@/constants/import";
import { DATE_ORDER_LABELS } from "@/resources/dateOrder";
import { IMPORT_FIELD_LABELS, MAPPING_SOURCE_NOTES, importsContent } from "@/resources/imports";
import { ImportBlockMapping, ImportPartProps, PublicImport } from "@/types/import";
import { DateOrder, HttpMethod } from "@/utils/enum";
import { ImportField } from "@/utils/importEnum";

const FIELD_OPTIONS = Object.values(ImportField).map((field) => ({ value: field, label: IMPORT_FIELD_LABELS[field] }));
// Fields a table may use more than once.
const REPEATABLE = [ImportField.Notes, ImportField.Ignore];

// The proposal shown as "Column D "Amt Pd" → Payment amount", one table at
// a time; any line can be changed. Saving reads every row with code.
export default function MappingStep({ batch, onChange }: ImportPartProps) {
  const save = useHttp();
  const sheet = useHttp();
  const [blocks, setBlocks] = useState<ImportBlockMapping[]>(batch.mapping?.blocks ?? []);
  const [dateOrder, setDateOrder] = useState(batch.dateOrder);
  const [problem, setProblem] = useState<string | null>(null);

  const setField = (block: number, column: string, field: ImportField) =>
    setBlocks((was) => was.map((one) => (one.block === block ? { ...one, columns: one.columns.map((col) => (col.column === column ? { ...col, field } : col)) } : one)));

  const submit = () => {
    const fields = blocks.flatMap((block) => block.columns.map((column) => column.field));
    if (!fields.some((field) => [ImportField.BuyerName, ImportField.Phone, ImportField.Amount].includes(field))) return setProblem(importsContent.mappingNeedsField);
    for (const block of blocks) {
      const used = block.columns.map((column) => column.field).filter((field) => !REPEATABLE.includes(field));
      const twice = used.find((field, index) => used.indexOf(field) !== index);
      if (twice) return setProblem(importsContent.mappingDuplicate(IMPORT_FIELD_LABELS[twice]));
    }
    setProblem(null);
    save.sendHttpRequest({
      requestConfig: {
        url: importActionApi(batch.id, "mapping"),
        method: HttpMethod.Put,
        body: { dateOrder, blocks: blocks.map((block) => ({ block: block.block, columns: block.columns.map(({ column, field }) => ({ column, field })) })) },
      },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });
  };

  const chooseSheet = (name: string) =>
    sheet.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "sheet"), method: HttpMethod.Put, body: { sheet: name } },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });

  return (
    <section aria-labelledby="mapping-title" className="flex flex-col gap-4">
      <h2 id="mapping-title" className="text-title-l font-inter-700 text-c0f172a">
        {importsContent.mapTitle}
      </h2>
      {batch.mapping && <p className="text-c14 text-c5b6b80">{MAPPING_SOURCE_NOTES[batch.mapping.proposedBy]}</p>}
      <FormError message={problem ?? save.error ?? sheet.error} />
      {batch.sheetNames.length > 1 && (
        <Select
          label={importsContent.sheet}
          value={batch.sheet ?? ""}
          onChange={(event) => chooseSheet(event.target.value)}
          options={batch.sheetNames.map((name) => ({ value: name, label: name }))}
        />
      )}
      {blocks.map((block) => (
        <fieldset key={block.block} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
          {blocks.length > 1 && <legend className="px-1 text-c14 font-inter-600 text-c0f172a">{importsContent.table(block.block, block.headerRow)}</legend>}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {block.columns.map((column) => (
              <Select
                key={column.column}
                label={importsContent.column(column.column, column.header)}
                value={column.field}
                onChange={(event) => setField(block.block, column.column, event.target.value as ImportField)}
                options={FIELD_OPTIONS}
              />
            ))}
          </div>
        </fieldset>
      ))}
      <Select
        label={importsContent.dateOrder}
        value={dateOrder}
        onChange={(event) => setDateOrder(event.target.value as DateOrder)}
        options={Object.values(DateOrder).map((value) => ({ value, label: DATE_ORDER_LABELS[value] }))}
      />
      <Button type="button" onClick={submit} isLoading={save.isLoading} className="self-start">
        {importsContent.saveMapping}
      </Button>
    </section>
  );
}
