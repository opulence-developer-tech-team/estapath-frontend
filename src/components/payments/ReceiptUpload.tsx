"use client";

import { ChangeEvent, useId, useState } from "react";
import Link from "next/link";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import ReceiptImage from "@/components/payments/ReceiptImage";
import { useHttp } from "@/hooks/useHttp";
import { PAYMENT_API, RECEIPT_ACCEPT, RECEIPT_MAX_BYTES, paymentPage } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { ReceiptUploadData } from "@/types/payment";
import { formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The receipt is uploaded as soon as it is chosen (the bytes, not a form):
// the API checks it is an image and says if another payment already has it.
export default function ReceiptUpload({
  value,
  onChange,
  timezone,
  locale,
}: {
  value: ReceiptUploadData | null;
  onChange: (value: ReceiptUploadData | null) => void;
  timezone: string;
  locale: string;
}) {
  const inputId = useId();
  const upload = useHttp();
  const [problem, setProblem] = useState<string | null>(null);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    setProblem(null);
    if (!file) return;
    if (file.size > RECEIPT_MAX_BYTES) return setProblem(paymentsContent.receiptTooBig);
    upload.sendHttpRequest({
      requestConfig: {
        url: PAYMENT_API.RECEIPTS,
        method: HttpMethod.Post,
        params: { name: file.name.slice(0, 200) },
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      },
      successRes: (res) => onChange(res.data.data as ReceiptUploadData),
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-c14 font-inter-500 text-c0f172a">
        {paymentsContent.receipt}
      </label>
      {!value && (
        <>
          <input
            id={inputId}
            type="file"
            accept={RECEIPT_ACCEPT}
            onChange={choose}
            disabled={upload.isLoading}
            aria-describedby={`${inputId}-hint`}
            className="block w-full text-c14 text-c334155 file:mr-3 file:h-11 file:rounded-c12 file:border file:border-ce2e8f0 file:bg-cffffff file:px-4 file:font-inter-600 file:text-c0f172a"
          />
          <p id={`${inputId}-hint`} className="text-c14 text-c5b6b80">
            {upload.isLoading ? paymentsContent.uploading : paymentsContent.receiptHint}
          </p>
        </>
      )}
      <FormError message={problem ?? upload.error} />
      {value && (
        <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3">
          <p className="text-c14 text-c0f172a">{paymentsContent.uploaded(value.file.originalName ?? value.file.id)}</p>
          <ReceiptImage id={value.file.id} className="max-h-48" link={false} />
          {value.duplicates.length > 0 && (
            <div role="alert" className="flex flex-col gap-1 rounded-c12 border border-cbe123c/30 bg-cfff1f2 p-3 text-c14 text-cbe123c">
              <p className="font-inter-600">{paymentsContent.duplicateReceipt}</p>
              <ul className="flex flex-col gap-1">
                {value.duplicates.map((row) => (
                  <li key={row.paymentId} className="tabular-nums">
                    {paymentsContent.duplicateLine(formatMoney(row.amountMinor, row.currency, locale), formatDateInZone(row.paidAt, timezone, locale))}{" "}
                    <Link href={paymentPage(row.paymentId)} target="_blank" className="font-inter-600 underline underline-offset-4">
                      {paymentsContent.viewPayment}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={() => onChange(null)}>
            {paymentsContent.removeReceipt}
          </Button>
        </div>
      )}
    </div>
  );
}
