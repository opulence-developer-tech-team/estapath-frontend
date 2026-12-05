"use client";

import { useEffect, useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import PaymentSummary from "@/components/payments/PaymentSummary";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { usePermission } from "@/hooks/usePermission";
import { recordPaymentPage, salePaymentsApi } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { PublicPayment } from "@/types/payment";
import { PublicSale } from "@/types/sale";
import { ButtonVariant, HttpMethod, Permission } from "@/utils/enum";

// The sale's payments, newest first, each with its status badge. A payment
// that has since moved to another sale says so.
export default function SalePayments({ sale, timezone, locale, version }: { sale: PublicSale; timezone: string; locale: string; version: number }) {
  const canRecord = usePermission(Permission.RecordPayments);
  const { sendHttpRequest, error } = useHttp();
  const [payments, setPayments] = useState<PublicPayment[] | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: salePaymentsApi(sale.id), method: HttpMethod.Get },
      successRes: (res) => setPayments(res.data.data.payments as PublicPayment[]),
    });
  }, [sendHttpRequest, sale.id, version]);

  return (
    <BuyerCard
      id="sale-payments"
      title={paymentsContent.salePaymentsTitle}
      aside={
        canRecord && sale.isActive ? (
          <ButtonLink href={recordPaymentPage({ buyerId: sale.buyer.id, saleId: sale.id })} variant={ButtonVariant.Secondary}>
            {paymentsContent.recordForSale}
          </ButtonLink>
        ) : undefined
      }
    >
      <FormError message={error} />
      {payments && payments.length === 0 && <p className="text-c14 text-c5b6b80">{paymentsContent.salePaymentsEmpty}</p>}
      {payments && payments.length > 0 && (
        <ul className="flex flex-col divide-y divide-cf1f5f9">
          {payments.map((payment) => (
            <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
              <PaymentSummary payment={payment} timezone={timezone} locale={locale} />
              {payment.sale?.id !== sale.id && <p className="mt-1 text-c12 text-c5b6b80">{paymentsContent.movedAway}</p>}
            </li>
          ))}
        </ul>
      )}
    </BuyerCard>
  );
}
