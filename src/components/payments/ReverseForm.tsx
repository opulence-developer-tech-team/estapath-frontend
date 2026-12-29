"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { usePayment } from "@/hooks/usePayment";
import { paymentActionApi, paymentPage } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { formText } from "@/utils/auth";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/utils/money";
import { ButtonVariant, HttpMethod, VerificationStatus, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

// /payments/[id]/reverse: the money never really came (a bounced transfer
// or cheque, a fake receipt). Not a refund: nothing is paid back.
export default function ReverseForm() {
  const router = useRouter();
  const { data, error } = usePayment();
  const { market } = useMarket();
  const save = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [formError, setFormError] = useState<string | null>(null);

  if (!data || !market) return error ? <FormError message={error} /> : <LoadingState message={paymentsContent.loadingPayment} shape={LoadingShape.Form} />;
  const { payment } = data;
  const money = (minor: number) => formatMoney(minor, payment.currency, market.locale);
  const back = (
    <Link href={paymentPage(payment.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
      {paymentsContent.paymentTitle(money(payment.amountMinor))}
    </Link>
  );
  if (payment.verificationStatus !== VerificationStatus.Confirmed || payment.remainingMinor === 0) {
    return (
      <>
        {back}
        <FormError message={payment.remainingMinor === 0 && payment.verificationStatus === VerificationStatus.Confirmed ? paymentsContent.nothingLeft : paymentsContent.onlyConfirmed} />
      </>
    );
  }

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountMinor = toMinorUnits(formText(form, "amount"), payment.currency);
    const reason = formText(form, "reason");
    const problem = amountMinor === null || amountMinor < 1 ? paymentsContent.badAmount : !reason ? paymentsContent.needReason : null;
    setFormError(problem);
    if (problem) return;
    const body = { amountMinor, reason };
    save.sendHttpRequest({
      requestConfig: { url: paymentActionApi(payment.id, "reverse"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: () => router.push(paymentPage(payment.id)),
    });
  };

  return (
    <>
      {back}
      <PageHeader title={paymentsContent.reverseTitle} description={paymentsContent.reverseDescription} />
      <form onSubmit={handleSubmit} aria-label={paymentsContent.reverseTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={formError ?? save.error} />
        <Input
          label={paymentsContent.reverseAmount(payment.currency)} placeholder={placeholders.amount}
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          className="tabular-nums"
          defaultValue={fromMinorUnits(payment.remainingMinor, payment.currency)}
          hint={paymentsContent.reverseAmountHint(money(payment.remainingMinor))}
          required
        />
        <TextArea label={paymentsContent.reverseReason} placeholder={placeholders.reverseReason} name="reason" rows={3} maxLength={500} required />
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="submit" variant={ButtonVariant.Danger} isLoading={save.isLoading}>
            {paymentsContent.saveReverse}
          </Button>
          <Button variant={ButtonVariant.Secondary} onClick={() => router.push(paymentPage(payment.id))}>
            {paymentsContent.cancel}
          </Button>
        </div>
      </form>
    </>
  );
}
