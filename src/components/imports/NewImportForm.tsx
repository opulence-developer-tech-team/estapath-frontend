"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter, useSearchParams } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import MissingStep from "@/components/shared/MissingStep";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import ImportSteps from "@/components/imports/ImportSteps";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { ROUTES } from "@/constants/auth";
import { ESTATE_API } from "@/constants/estate";
import {
  IMPORT_API,
  MAX_PHOTOS,
  PHOTO_ACCEPT,
  PHOTO_MAX_BYTES,
  SHEET_ACCEPT,
  SHEET_MAX_BYTES,
  UPLOAD_TIMEOUT_MS,
  importActionApi,
  importPage,
} from "@/constants/import";
import { formatUsd } from "@/resources/ai";
import { DATE_ORDER_LABELS } from "@/resources/dateOrder";
import { KIND_LABELS, importsContent } from "@/resources/imports";
import { PublicEstate } from "@/types/estate";
import { ImportSummary, PublicImport } from "@/types/import";
import { ApiErrorBody } from "@/types/http";
import { DateOrder, EstateStatus, HttpMethod, LoadingShape } from "@/utils/enum";
import { ImportSourceKind, ImportStep } from "@/utils/importEnum";

const MB = 1024 * 1024;
const OCTET = { "Content-Type": "application/octet-stream" };

// /imports/new[?estateId=]: the estate (pre-filled from the address or when
// there is only one), a sheet or ledger photos, and the date order and
// currency from the company's market. Nothing but the import is saved.
export default function NewImportForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { market } = useMarket();
  const estatesHttp = useHttp();
  const upload = useHttp();
  const lookup = useHttp();
  const [estates, setEstates] = useState<PublicEstate[] | null>(null);
  const [kind, setKind] = useState(ImportSourceKind.Sheet);
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [sameFile, setSameFile] = useState<string | null>(null);
  // Photos uploaded, waiting for "read anyway" past the AI allowance.
  const [costCheck, setCostCheck] = useState<{ batchId: string; message: string } | null>(null);

  useEffect(() => {
    estatesHttp.sendHttpRequest({
      requestConfig: { url: ESTATE_API.ESTATES, method: HttpMethod.Get },
      successRes: (res) => setEstates((res.data.data.estates as PublicEstate[]).filter((estate) => estate.status !== EstateStatus.Archived)),
    });
  }, [estatesHttp.sendHttpRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!estates || !market) return estatesHttp.error ? <FormError message={estatesHttp.error} /> : <LoadingState message={importsContent.loading} shape={LoadingShape.Form} />;
  if (estates.length === 0) {
    return (
      <>
        <PageHeader title={importsContent.uploadTitle} />
        <MissingStep message={importsContent.noEstates} href={ROUTES.ESTATE_NEW} label={importsContent.addEstate} />
      </>
    );
  }

  const asked = params.get("estateId");
  const preselected = estates.find((estate) => estate.id === asked)?.id ?? (estates.length === 1 ? estates[0].id : "");
  const dateOrder = market.dateOrder ?? DateOrder.DayFirst;
  const busy = upload.isLoading || progress !== null;

  // A 409 for the same file names the earlier import: offer to open it.
  const remember409 = (res: { status: number; data: ApiErrorBody }) => {
    const earlier = (res.data.data as { batch?: { id: string } } | null)?.batch?.id;
    if (res.status === 409 && earlier) setSameFile(earlier);
  };

  const read = async (batchId: string, acceptCost: boolean) => {
    setProgress(importsContent.readPages);
    let ok = false;
    await upload.sendHttpRequest({
      requestConfig: { url: importActionApi(batchId, "read"), method: HttpMethod.Post, body: { acceptCost } },
      successRes: () => {
        ok = true;
      },
      errorRes: (res) => {
        const cost = res.data.data as { estimateMicroUsd?: number; leftMicroUsd?: number } | null;
        if (res.status !== 409 || cost?.estimateMicroUsd === undefined) return;
        setCostCheck({ batchId, message: importsContent.readCost(formatUsd(cost.estimateMicroUsd), formatUsd(cost.leftMicroUsd ?? 0)) });
        return false;
      },
    });
    setProgress(null);
    if (ok) router.push(importPage(batchId));
  };

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProblem(null);
    setSameFile(null);
    const form = new FormData(event.currentTarget);
    const estateId = String(form.get("estateId") ?? "");
    const files = form.getAll(kind === ImportSourceKind.Sheet ? "sheet" : "photos").filter((value): value is File => value instanceof File && value.size > 0);
    const max = kind === ImportSourceKind.Sheet ? SHEET_MAX_BYTES : PHOTO_MAX_BYTES;
    const issue = !estateId
      ? importsContent.chooseEstate
      : files.length === 0
        ? kind === ImportSourceKind.Sheet
          ? importsContent.chooseFile
          : importsContent.choosePhotos
        : files.length > MAX_PHOTOS
          ? importsContent.tooManyPhotos(MAX_PHOTOS)
          : (files.find((file) => file.size > max) && importsContent.fileTooLarge(files.find((file) => file.size > max)!.name, max / MB)) || null;
    if (issue) return setProblem(issue);

    let batch: PublicImport | null = null;
    if (files.length > 1) setProgress(importsContent.pageOf(1, files.length));
    await upload.sendHttpRequest({
      requestConfig: {
        url: IMPORT_API.IMPORTS,
        method: HttpMethod.Post,
        params: { estateId, kind, name: files[0].name.slice(0, 200) },
        body: files[0],
        headers: OCTET,
        timeout: UPLOAD_TIMEOUT_MS,
      },
      successRes: (res) => {
        batch = res.data.data.batch as PublicImport;
      },
      errorRes: remember409,
      // It may have been saved: look for an import of this file in the last
      // hour and offer to open it (A1).
      onTimeout: () =>
        void lookup.sendHttpRequest({
          requestConfig: { url: IMPORT_API.IMPORTS, method: HttpMethod.Get },
          successRes: (res) => {
            const since = Date.now() - 60 * 60 * 1000;
            const name = files[0].name.slice(0, 200);
            const found = (res.data.data.imports as ImportSummary[]).find(
              (row) => row.estate.id === estateId && row.name === name && new Date(row.createdAt).getTime() > since
            );
            if (found) setSameFile(found.id);
          },
        }),
    });
    const created = batch as PublicImport | null;
    if (!created) return setProgress(null);
    if (kind === ImportSourceKind.Sheet) return router.push(importPage(created.id));

    for (let index = 1; index < files.length; index++) {
      setProgress(importsContent.pageOf(index + 1, files.length));
      let added = false;
      await upload.sendHttpRequest({
        requestConfig: { url: importActionApi(created.id, "pages"), method: HttpMethod.Post, params: { name: files[index].name.slice(0, 200) }, body: files[index], headers: OCTET, timeout: UPLOAD_TIMEOUT_MS },
        successRes: () => {
          added = true;
        },
      });
      if (!added) return setProgress(null);
    }
    await read(created.id, false);
  };

  return (
    <>
      <Link href={ROUTES.IMPORTS} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {importsContent.back}
      </Link>
      <ImportSteps current={ImportStep.Upload} />
      <PageHeader title={importsContent.uploadTitle} description={importsContent.uploadDescription} />
      <form onSubmit={handleSubmit} aria-label={importsContent.uploadTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={problem ?? upload.error} />
        {sameFile && (
          <Link href={importPage(sameFile)} className="inline-flex min-h-11 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {importsContent.sameFile}
          </Link>
        )}
        <Select
          label={importsContent.estate}
          name="estateId"
          defaultValue={preselected}
          options={[...(preselected ? [] : [{ value: "", label: importsContent.chooseEstate }]), ...estates.map((estate) => ({ value: estate.id, label: estate.name }))]}
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-c14 font-inter-500 text-c0f172a">{importsContent.kind}</legend>
          {Object.values(ImportSourceKind).map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-c16 text-c0f172a">
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="size-5 accent-c1a5c48" />
              {KIND_LABELS[value]}
            </label>
          ))}
        </fieldset>
        {kind === ImportSourceKind.Sheet ? (
          <FileField key="sheet" name="sheet" label={importsContent.sheetFile} hint={importsContent.sheetHint(SHEET_MAX_BYTES / MB)} accept={SHEET_ACCEPT} />
        ) : (
          <FileField key="photos" name="photos" label={importsContent.photoFiles} hint={importsContent.photoHint(MAX_PHOTOS, PHOTO_MAX_BYTES / MB)} accept={PHOTO_ACCEPT} multiple />
        )}
        <p className="text-c14 text-c5b6b80">{importsContent.keepCopy}</p>
        <div className="flex flex-col gap-1">
          <p className="text-c14 font-inter-500 text-c0f172a">{importsContent.dateOrder}</p>
          <p className="text-c16 text-c0f172a">{DATE_ORDER_LABELS[dateOrder]}</p>
          <p className="text-c14 text-c5b6b80">{importsContent.dateOrderHint}</p>
        </div>
        <p className="text-c14 text-c5b6b80">{importsContent.currency(market.currency)}</p>
        {progress && (
          <p role="status" className="text-c14 font-inter-600 text-c0f172a">
            {progress}
          </p>
        )}
        {costCheck ? (
          <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4">
            <p className="text-c14 text-c0f172a">{costCheck.message}</p>
            <Button type="button" isLoading={busy} onClick={() => void read(costCheck.batchId, true)}>
              {importsContent.readAnyway}
            </Button>
          </div>
        ) : (
          <Button type="submit" isLoading={busy} className="self-start">
            {importsContent.upload}
          </Button>
        )}
      </form>
    </>
  );
}

function FileField({ name, label, hint, accept, multiple }: { name: string; label: string; hint: string; accept: string; multiple?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`import-${name}`} className="text-c14 font-inter-500 text-c0f172a">
        {label}
      </label>
      <input
        id={`import-${name}`}
        name={name}
        type="file"
        accept={accept}
        multiple={multiple}
        aria-describedby={`import-${name}-hint`}
        className="min-h-12 w-full rounded-c12 border border-c7c8ba1 bg-cffffff p-2 text-c14 text-c0f172a file:mr-3 file:min-h-10 file:rounded-c10 file:border-0 file:bg-ce6f0ec file:px-3 file:font-inter-600 file:text-c1a5c48"
      />
      <p id={`import-${name}-hint`} className="text-c14 text-c5b6b80">
        {hint}
      </p>
    </div>
  );
}
