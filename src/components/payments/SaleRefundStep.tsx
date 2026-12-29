"use client";

import { useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import PaymentSummary from "@/components/payments/PaymentSummary";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { useSale } from "@/hooks/useSale";
import { salePage } from "@/constants/sale";
import { paymentRefundPage, salePaymentsApi, saleRefundPage } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { salesContent } from "@/resources/sales";
import { RootState } from "@/store/redux";
import { PublicPayment } from "@/types/payment";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod, VerificationStatus, LoadingShape } from "@/utils/enum";

// /sales/[id]/refund: the refund step offered after a sale is cancelled or
// its plan changed. The sale's confirmed payments with money left on them;
// each refund is recorded against the payment it came from.
export default function SaleRefundStep() {
  const { data, error } = useSale();
  const { market } = useMarket();
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const { sendHttpRequest: loadRequest, error: requestError } = useHttp();
  const [payments, setPayments] = useState<PublicPayment[] | null>(null);
  const saleId = data?.sale.id;

  useEffect(() => {
    if (!saleId) return;
    loadRequest({
      requestConfig: { url: salePaymentsApi(saleId), method: HttpMethod.Get },
      successRes: (res) =>
        setPayments(
          (res.data.data.payments as PublicPayment[]).filter((row) => row.sale?.id === saleId && row.verificationStatus === VerificationStatus.Confirmed && row.remainingMinor > 0)
        ),
    });
  }, [loadRequest, saleId]);

  if (!data || !market || !payments) {
    const failed = error ?? requestError;
    return failed ? <FormError message={failed} /> : <LoadingState message={salesContent.loadingSale} shape={LoadingShape.Form} />;
  }
  const { sale } = data;

  return (
    <>
      <Link href={salePage(sale.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {paymentsContent.backToSale(sale.unit.label)}
      </Link>
      <PageHeader title={paymentsContent.saleRefundTitle} description={paymentsContent.saleRefundDescription} />
      {payments.length === 0 ? (
        <EmptyState message={paymentsContent.saleRefundEmpty} />
      ) : (
        <ul aria-label={paymentsContent.salePaymentsTitle} className="flex flex-col gap-3">
          {payments.map((payment) => (
            <li key={payment.id} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <PaymentSummary payment={payment} timezone={timezone} locale={market.locale} />
                <p className="text-c14 tabular-nums text-c334155">{paymentsContent.leftOnPayment(formatMoney(payment.remainingMinor, payment.currency, market.locale))}</p>
              </div>
              <ButtonLink href={`${paymentRefundPage(payment.id)}?returnTo=${encodeURIComponent(saleRefundPage(sale.id))}`} variant={ButtonVariant.Secondary} className="sm:shrink-0">
                {paymentsContent.refundFromThis}
              </ButtonLink>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
