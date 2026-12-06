"use client";

import { SubmitEvent, useState } from "react";
import PaymentSummary from "@/components/payments/PaymentSummary";
import ReceiptImage from "@/components/payments/ReceiptImage";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { paymentActionApi } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { PaymentDetailData, PublicPayment } from "@/types/payment";
import { formText } from "@/utils/auth";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

// One payment in the verification queue: its receipt beside it, Confirm,
// or Reject with a reason. Someone else may decide first: the answer says
// so and the queue reloads.
export default function VerifyItem({
  payment,
  timezone,
  locale,
  onDecided,
  onStale,
}: {
  payment: PublicPayment;
  timezone: string;
  locale: string;
  onDecided: (payment: PublicPayment, message: string) => void;
  onStale: (message: string) => void;
}) {
  const decide = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [rejecting, setRejecting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const send = (action: "confirm" | "reject", body: Record<string, unknown>, message: string) =>
    decide.sendHttpRequest({
      requestConfig: { url: paymentActionApi(payment.id, action), method: HttpMethod.Post, body, headers: idempotencyHeaders({ action, body }) },
      successRes: (res) => onDecided((res.data.data as PaymentDetailData).payment, message),
      errorRes: (res) => {
        // Decided elsewhere (or moved away): the queue says why and reloads.
        if (res.status !== 409 && res.status !== 404) return;
        onStale(res.data?.description ?? paymentsContent.loading);
        return false;
      },
    });

  const reject = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = formText(new FormData(event.currentTarget), "reason");
    setFormError(reason ? null : paymentsContent.needReason);
    if (reason) send("reject", { reason }, paymentsContent.rejected);
  };

  return (
    <li className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <PaymentSummary payment={payment} timezone={timezone} locale={locale} />
        {payment.receipt ? <ReceiptImage id={payment.receipt.id} className="max-h-56" /> : <p className="text-c14 text-c5b6b80">{paymentsContent.noReceipt}</p>}
      </div>
      <div className="flex flex-col gap-2 sm:w-64 sm:shrink-0">
        <FormError message={formError ?? decide.error} />
        {rejecting ? (
          <form onSubmit={reject} aria-label={`${paymentsContent.reject}: ${payment.id}`} className="flex flex-col gap-2" noValidate>
            <TextArea label={paymentsContent.rejectReason} placeholder={placeholders.rejectReason} name="reason" rows={2} maxLength={500} hint={paymentsContent.rejectHint} required />
            <Button type="submit" variant={ButtonVariant.Danger} isLoading={decide.isLoading}>
              {paymentsContent.confirmReject}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => setRejecting(false)}>
              {paymentsContent.cancel}
            </Button>
          </form>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-1">
            <Button isLoading={decide.isLoading} onClick={() => send("confirm", {}, paymentsContent.confirmed)}>
              {paymentsContent.confirm}
            </Button>
            <Button variant={ButtonVariant.Secondary} onClick={() => setRejecting(true)}>
              {paymentsContent.reject}
            </Button>
          </div>
        )}
      </div>
    </li>
  );
}
