"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import ReceiptUpload from "@/components/payments/ReceiptUpload";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import { useHttp } from "@/hooks/useHttp";
import { forgetIdempotencyKey, useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { usePermission } from "@/hooks/usePermission";
import { ROUTES } from "@/constants/auth";
import { buyerApi, buyerPage } from "@/constants/buyer";
import { saleApi, salePage } from "@/constants/sale";
import { PAYMENT_API, paymentPage, salePaymentsApi } from "@/constants/payment";
import RecentlyRecorded from "@/components/payments/RecentlyRecorded";
import { methodLabel, paymentsContent } from "@/resources/payments";
import { RootState } from "@/store/redux";
import { PublicBuyer } from "@/types/buyer";
import { PaymentDetailData, PossibleDuplicate, PublicPayment, ReceiptUploadData } from "@/types/payment";
import { SaleDetailData } from "@/types/sale";
import { formText } from "@/utils/auth";
import { dateInZone, formatDateInZone, formatInZone, todayInZone } from "@/utils/format";
import { formatMoney, toMinorUnits } from "@/utils/money";
import { ButtonVariant, HttpMethod, MessageResponse, PaymentList, Permission, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";

// /payments/new?buyerId=&saleId=: record what a buyer sent, on a phone.
// From a sale page the buyer and sale are fixed; from the payments page
// there is no buyer and it goes to the unmatched list.
export default function RecordPaymentForm() {
  const router = useRouter();
  const params = useSearchParams();
  const buyerId = params.get("buyerId") ?? undefined;
  const saleId = params.get("saleId") ?? undefined;
  const canRecord = usePermission(Permission.RecordPayments);
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { market, error: marketError } = useMarket();
  const { sendHttpRequest: loadContext, error: contextError } = useHttp();
  const save = useHttp();
  // Kept across a reload (A1): the same payment sent again is answered
  // from the first, never recorded twice.
  const keyName = `payment:${saleId ?? buyerId ?? "unmatched"}`;
  const idempotencyHeaders = useIdempotencyKey(keyName);
  const recheck = useHttp();
  const [duplicate, setDuplicate] = useState<{ existing: PossibleDuplicate; body: Record<string, unknown> } | null>(null);
  const [rechecked, setRechecked] = useState<PublicPayment[] | null>(null);
  const [buyer, setBuyer] = useState<PublicBuyer | null>(null);
  const [sale, setSale] = useState<SaleDetailData["sale"] | null>(null);
  const [receipt, setReceipt] = useState<ReceiptUploadData | null>(null);
  const [receiptUploading, setReceiptUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // The buyer and sale named in the address, to say who it is for.
  useEffect(() => {
    if (saleId) {
      loadContext({
        requestConfig: { url: saleApi(saleId), method: HttpMethod.Get },
        successRes: (res) => setSale((res.data.data as SaleDetailData).sale),
      });
    } else if (buyerId) {
      loadContext({
        requestConfig: { url: buyerApi(buyerId), method: HttpMethod.Get },
        successRes: (res) => setBuyer(res.data.data.buyer as PublicBuyer),
      });
    }
  }, [loadContext, buyerId, saleId]);

  if (!canRecord) return <FormError message={paymentsContent.noAccess} />;
  const waiting = !market || (saleId && !sale) || (!saleId && buyerId && !buyer);
  if (waiting) {
    const failed = marketError ?? contextError;
    return failed ? <FormError message={failed} /> : <LoadingState message={paymentsContent.loadingForm} shape={LoadingShape.Form} />;
  }
  const currency = market.currency;
  const locale = market.locale;
  const forName = sale?.buyer.name ?? buyer?.name;
  const backHref = sale ? salePage(sale.id) : buyer ? buyerPage(buyer.id) : ROUTES.PAYMENTS;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Never a payment without the receipt that is on its way (Part B bug).
    if (receiptUploading) {
      setFormError(paymentsContent.receiptStillUploading);
      return;
    }
    const form = new FormData(event.currentTarget);
    const amountMinor = toMinorUnits(formText(form, "amount"), currency);
    const paidAt = formText(form, "paidAt");
    const method = formText(form, "method");
    const last4 = formText(form, "senderAccountLast4");
    const problem =
      amountMinor === null || amountMinor < 1
        ? paymentsContent.badAmount
        : !paidAt
          ? paymentsContent.chooseADate
          : !method
            ? paymentsContent.chooseAMethod
            : last4 && !/^\d{4}$/.test(last4)
              ? paymentsContent.badLast4
              : null;
    setFormError(problem);
    if (problem) return;
    const optional = (name: string) => formText(form, name) || undefined;
    const body = {
      amountMinor,
      paidAt,
      method,
      reference: optional("reference"),
      senderName: optional("senderName"),
      senderBank: optional("senderBank"),
      senderAccountLast4: last4 || undefined,
      ...(sale ? { buyerId: sale.buyer.id, saleId: sale.id } : buyer ? { buyerId: buyer.id } : {}),
      ...(receipt && { receiptFileId: receipt.file.id }),
    };
    send(body);
  };

  const send = (body: Record<string, unknown>) => {
    setDuplicate(null);
    setRechecked(null);
    save.sendHttpRequest({
      requestConfig: { url: PAYMENT_API.PAYMENTS, method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => {
        forgetIdempotencyKey(keyName);
        router.push(paymentPage((res.data.data as PaymentDetailData).payment.id));
      },
      // The same buyer, amount, day and reference a moment ago: shown, and
      // recorded only if the person says so (A1).
      errorRes: (res) => {
        if (res.data?.message !== MessageResponse.PossibleDuplicate) return;
        setDuplicate({ existing: (res.data.data as { existingPayment: PossibleDuplicate }).existingPayment, body });
        return false;
      },
      // No answer in time: it may have been recorded. Read the payments with
      // this amount and date again, so the person can see.
      onTimeout: () =>
        recheck.sendHttpRequest({
          requestConfig: sale
            ? { url: salePaymentsApi(sale.id), method: HttpMethod.Get }
            : { url: PAYMENT_API.PAYMENTS, method: HttpMethod.Get, params: { list: buyer ? PaymentList.Verification : PaymentList.Unmatched } },
          successRes: (res) =>
            setRechecked(
              (res.data.data.payments as PublicPayment[]).filter(
                (payment) => payment.amountMinor === body.amountMinor && dateInZone(payment.paidAt, timezone) === String(body.paidAt) && (!buyer || payment.buyer?.id === buyer.id)
              )
            ),
        }),
    });
  };

  return (
    <>
      <Link href={backHref} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {sale ? paymentsContent.backToSale(sale.unit.label) : paymentsContent.back}
      </Link>
      <PageHeader title={paymentsContent.newTitle} description={paymentsContent.newDescription} />
      <form onSubmit={handleSubmit} aria-label={paymentsContent.newTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <p className="text-c16 text-c0f172a">{forName ? paymentsContent.newFor(forName, sale?.unit.label) : paymentsContent.newUnmatched}</p>
        <FormError message={formError ?? save.error} />
        {rechecked && <RecentlyRecorded payments={rechecked} timezone={timezone} locale={locale} />}
        {duplicate && (
          <section role="alert" aria-label={paymentsContent.possibleDuplicateTitle} className="flex flex-col gap-3 rounded-c12 border border-cf3d58a bg-cfff6df p-4">
            <h2 className="text-c16 font-inter-700 text-c0f172a">{paymentsContent.possibleDuplicateTitle}</h2>
            <p className="text-c14 text-c0f172a tabular-nums">
              {paymentsContent.possibleDuplicateText(
                formatMoney(duplicate.existing.amountMinor, currency, locale),
                formatDateInZone(duplicate.existing.paidAt, timezone, locale),
                formatInZone(duplicate.existing.recordedAt, timezone, locale)
              )}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:flex">
              <Button type="button" onClick={() => send({ ...duplicate.body, confirmDuplicate: true })} isLoading={save.isLoading}>
                {paymentsContent.recordAnyway}
              </Button>
              <Link href={paymentPage(duplicate.existing.id)} className="inline-flex min-h-12 items-center justify-center rounded-c8 border border-ce2e8f0 px-4 text-c14 font-inter-600 text-c0f172a">
                {paymentsContent.openEarlier}
              </Link>
            </div>
          </section>
        )}
        <ReceiptUpload value={receipt} onChange={setReceipt} onUploading={setReceiptUploading} timezone={timezone} locale={locale} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={paymentsContent.amount(currency)} placeholder={placeholders.amount} name="amount" inputMode="decimal" autoComplete="off" className="tabular-nums" hint={paymentsContent.amountHint} required />
          <Input label={paymentsContent.paidAt} name="paidAt" type="date" defaultValue={todayInZone(timezone)} max={todayInZone(timezone)} className="tabular-nums" required />
        </div>
        <Select
          label={paymentsContent.method}
          name="method"
          defaultValue={market.paymentMethods.length === 1 ? market.paymentMethods[0] : ""}
          options={[{ value: "", label: paymentsContent.chooseMethod }, ...market.paymentMethods.map((value) => ({ value, label: methodLabel(value) }))]}
        />
        <Input label={paymentsContent.reference} placeholder={placeholders.reference} name="reference" maxLength={100} autoComplete="off" hint={paymentsContent.referenceHint} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Input label={paymentsContent.senderName} placeholder={placeholders.senderName} name="senderName" maxLength={120} autoComplete="off" />
          <Input label={paymentsContent.senderBank} placeholder={placeholders.senderBank} name="senderBank" maxLength={80} autoComplete="off" />
        </div>
        <Input label={paymentsContent.senderLast4} placeholder={placeholders.last4} name="senderAccountLast4" inputMode="numeric" maxLength={4} autoComplete="off" className="tabular-nums" />
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="submit" isLoading={save.isLoading}>
            {paymentsContent.save}
          </Button>
          <Button variant={ButtonVariant.Secondary} onClick={() => router.push(backHref)}>
            {paymentsContent.cancel}
          </Button>
        </div>
      </form>
    </>
  );
}
