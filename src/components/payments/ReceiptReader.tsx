"use client";

import { ChangeEvent, useId, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Icon from "@/components/shared/Icon";
import { useHttp } from "@/hooks/useHttp";
import { PAYMENT_API, RECEIPT_ACCEPT, RECEIPT_MAX_BYTES } from "@/constants/payment";
import { AI_REQUEST_TIMEOUT_MS } from "@/constants/estate";
import { RECEIPT_API, RECEIPT_TEXT_MAX } from "@/constants/receipt";
import { receiptFileContent, receiptReaderContent } from "@/resources/receiptReader";
import { buyerPlaceholders } from "@/resources/placeholdersBuyer";
import { ReceiptUploadData } from "@/types/payment";
import { ReceiptRead } from "@/types/receipt";
import { ButtonVariant, HttpMethod, IconName } from "@/utils/enum";

// 5c: the violet Estapath AI panel that reads a receipt. On a phone,
// "Read a receipt" opens the picker; choosing a photo uploads and reads it
// with no further tap. A pasted alert is read with "Read the alert".
export default function ReceiptReader({
  buyerId,
  onRead,
  compact = false,
}: {
  buyerId?: string;
  onRead: (read: ReceiptRead, upload: ReceiptUploadData | null) => void;
  compact?: boolean;
}) {
  const inputId = useId();
  const alertId = useId();
  const upload = useHttp();
  const reader = useHttp();
  const [problem, setProblem] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");

  const busy = upload.isLoading || reader.isLoading;

  const read = (body: Record<string, unknown>, uploaded: ReceiptUploadData | null) =>
    reader.sendHttpRequest({
      requestConfig: { url: RECEIPT_API.READ, method: HttpMethod.Post, body: { ...body, ...(buyerId && { buyerId }) }, timeout: AI_REQUEST_TIMEOUT_MS },
      successRes: (res) => {
        setPasting(false);
        setText("");
        onRead(res.data.data as ReceiptRead, uploaded);
      },
    });

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setProblem(null);
    if (!file) return;
    if (file.size > RECEIPT_MAX_BYTES) return setProblem(receiptFileContent.receiptTooBig);
    void upload.sendHttpRequest({
      requestConfig: {
        url: PAYMENT_API.RECEIPTS,
        method: HttpMethod.Post,
        params: { name: file.name.slice(0, 200) },
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      },
      successRes: (res) => {
        const uploaded = res.data.data as ReceiptUploadData;
        void read({ receiptFileId: uploaded.file.id }, uploaded);
      },
    });
  };

  const readAlert = () => {
    setProblem(null);
    if (text.trim().length < 10) return setProblem(receiptReaderContent.alertTooShort);
    void read({ text: text.trim() }, null);
  };

  return (
    <section aria-labelledby={`${inputId}-title`} className="flex flex-col gap-3 rounded-c12 border border-c5b21b6/30 bg-cf5f3ff p-4">
      <div className="flex flex-col gap-1">
        <h2 id={`${inputId}-title`} className="inline-flex items-center gap-2 text-c16 font-inter-700 text-c5b21b6">
          <Icon name={IconName.Sparkle} className="size-5" />
          {compact ? receiptReaderContent.buyerCardTitle : receiptReaderContent.title}
        </h2>
        <p className="text-c14 text-c334155">{compact ? receiptReaderContent.buyerCardHint : receiptReaderContent.intro}</p>
      </div>
      {!pasting && (
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <label
            htmlFor={inputId}
            aria-disabled={busy}
            className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-c12 bg-c5b21b6 px-5 text-c16 font-inter-600 text-cffffff focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-c5b21b6 aria-disabled:cursor-wait aria-disabled:opacity-70 has-disabled:cursor-not-allowed has-disabled:bg-c5b6b80"
          >
            <Icon name={IconName.Upload} className="size-5" />
            {receiptReaderContent.readPhoto}
            <input id={inputId} type="file" accept={RECEIPT_ACCEPT} onChange={choose} disabled={busy} aria-describedby={`${inputId}-hint`} className="sr-only" />
          </label>
          <Button variant={ButtonVariant.Secondary} onClick={() => setPasting(true)} disabled={busy} className="border-c5b21b6/40 text-c5b21b6">
            {receiptReaderContent.pasteAlert}
          </Button>
        </div>
      )}
      {!pasting && (
        <p id={`${inputId}-hint`} className="text-c14 text-c5b6b80">
          {receiptReaderContent.readPhotoHint} {receiptReaderContent.privacyNote}
        </p>
      )}
      {pasting && (
        <div className="flex flex-col gap-2">
          <label htmlFor={alertId} className="text-c14 font-inter-500 text-c0f172a">
            {receiptReaderContent.alertLabel}
          </label>
          <textarea
            id={alertId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={RECEIPT_TEXT_MAX}
            rows={5}
            placeholder={buyerPlaceholders.bankAlert}
            autoFocus
            className="w-full rounded-c8 border border-c7c8ba1 bg-cffffff px-4 py-3 text-c16 text-c0f172a placeholder:text-c5b6b80"
          />
          <p className="text-c14 text-c5b6b80">{receiptReaderContent.privacyNote}</p>
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <Button type="button" onClick={readAlert} isLoading={reader.isLoading} className="bg-c5b21b6 hover:bg-c5b21b6/90">
              {receiptReaderContent.readAlert}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => setPasting(false)} disabled={busy}>
              {receiptReaderContent.cancelPaste}
            </Button>
          </div>
        </div>
      )}
      {busy && (
        <p role="status" className="text-c14 font-inter-500 text-c5b21b6">
          {upload.isLoading ? receiptReaderContent.uploading : receiptReaderContent.reading}
        </p>
      )}
      <FormError message={problem ?? upload.error ?? reader.error} />
    </section>
  );
}
