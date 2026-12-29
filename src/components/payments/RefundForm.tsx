"use client";

import { SubmitEvent, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { usePayment } from "@/hooks/usePayment";
import { paymentActionApi, paymentPage } from "@/constants/payment";
import { methodLabel, paymentsContent } from "@/resources/payments";
import { RootState } from "@/store/redux";
import { formText } from "@/utils/auth";
import { todayInZone } from "@/utils/format";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/utils/money";
import { ButtonVariant, HttpMethod, VerificationStatus, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

const RETURN_TO = /^\/sales\/[a-f0-9]{24}(\/refund)?$/;

// /payments/[id]/refund: money that did arrive, paid back to the buyer.
// From credit and money held on the buyer first; from instalments only when
// ticked (Q24). Not a reversal.
export default function RefundForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { data, error } = usePayment();
  const { market } = useMarket();
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const save = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [formError, setFormError] = useState<string | null>(null);
  const [fromInstalments, setFromInstalments] = useState<boolean | null>(null);

  if (!data || !market) return error ? <FormError message={error} /> : <LoadingState message={paymentsContent.loadingPayment} shape={LoadingShape.Form} />;
  const { payment } = data;
  const money = (minor: number) => formatMoney(minor, payment.currency, market.locale);
  // Where to go after: back to the sale's refund step (only a sale page of
  // this app, never another site), or the payment.
  const asked = params.get("returnTo") ?? "";
  const returnTo = RETURN_TO.test(asked) ? asked : paymentPage(payment.id);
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
  // Nothing in credit: the refund can only come from instalments.
  const takeFromInstalments = fromInstalments ?? payment.refundableMinor === 0;
  const limit = takeFromInstalments ? payment.remainingMinor : payment.refundableMinor;
  const today = todayInZone(timezone);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const amountMinor = toMinorUnits(formText(form, "amount"), payment.currency);
    const payoutReference = formText(form, "payoutReference");
    const reason = formText(form, "reason");
    const method = formText(form, "method");
    const problem =
      amountMinor === null || amountMinor < 1
        ? paymentsContent.badAmount
        : !method
          ? paymentsContent.chooseAMethod
          : !payoutReference
            ? paymentsContent.needPayoutReference
            : !reason
              ? paymentsContent.needReason
              : null;
    setFormError(problem);
    if (problem) return;
    const body = { amountMinor, method, payoutReference, paidOutAt: formText(form, "paidOutAt") || today, reason, fromInstalments: takeFromInstalments };
    save.sendHttpRequest({
      requestConfig: { url: paymentActionApi(payment.id, "refund"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: () => router.push(returnTo),
    });
  };

  return (
    <>
      {back}
      <PageHeader title={paymentsContent.refundTitle} description={paymentsContent.refundDescription} />
      <form onSubmit={handleSubmit} aria-label={paymentsContent.refundTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={formError ?? save.error} />
        <p className="text-c14 tabular-nums text-c334155">
          {payment.refundableMinor > 0 ? paymentsContent.refundFromCredit(money(payment.refundableMinor)) : paymentsContent.refundNothingFromCredit}
        </p>
        <label className="flex min-h-11 items-start gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3 text-c14 text-c0f172a">
          <input
            type="checkbox"
            name="fromInstalments"
            className="mt-0.5 size-5 shrink-0 accent-c1a5c48"
            checked={takeFromInstalments}
            disabled={payment.refundableMinor === 0}
            onChange={(event) => setFromInstalments(event.target.checked)}
          />
          <span>
            <span className="block font-inter-600">{paymentsContent.fromInstalments}</span>
            <span className="block tabular-nums text-c5b6b80">{paymentsContent.fromInstalmentsHint(money(payment.remainingMinor))}</span>
          </span>
        </label>
        <Input
          key={limit}
          label={paymentsContent.refundAmount(payment.currency)} placeholder={placeholders.amount}
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          className="tabular-nums"
          defaultValue={fromMinorUnits(limit, payment.currency)}
          required
        />
        <div className="grid gap-5 sm:grid-cols-2">
          <Select
            label={paymentsContent.payoutMethod}
            name="method"
            defaultValue={market.paymentMethods.includes(payment.method) ? payment.method : ""}
            options={[{ value: "", label: paymentsContent.chooseMethod }, ...market.paymentMethods.map((value) => ({ value, label: methodLabel(value) }))]}
          />
          <Input label={paymentsContent.paidOutAt} name="paidOutAt" type="date" defaultValue={today} max={today} className="tabular-nums" required />
        </div>
        <Input label={paymentsContent.payoutReference} placeholder={placeholders.payoutReference} name="payoutReference" maxLength={100} autoComplete="off" hint={paymentsContent.payoutReferenceHint} required />
        <TextArea label={paymentsContent.refundReason} placeholder={placeholders.refundReason} name="reason" rows={3} maxLength={500} required />
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="submit" isLoading={save.isLoading}>
            {paymentsContent.saveRefund}
          </Button>
          <Button variant={ButtonVariant.Secondary} onClick={() => router.push(returnTo)}>
            {paymentsContent.cancel}
          </Button>
        </div>
      </form>
    </>
  );
}
