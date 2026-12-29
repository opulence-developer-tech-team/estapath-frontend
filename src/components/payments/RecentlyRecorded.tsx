"use client";

import Link from "@/components/shared/PageLink";
import { paymentPage } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { PublicPayment } from "@/types/payment";
import { formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";

interface RecentlyRecordedProps {
  payments: PublicPayment[];
  timezone: string;
  locale?: string;
}

// After a save timed out (A1): the payments recorded with the same amount
// and date, read again, so the person can see whether it went through.
export default function RecentlyRecorded({ payments, timezone, locale }: RecentlyRecordedProps) {
  return (
    <section aria-label={paymentsContent.recentlyRecordedTitle} className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4">
      <h2 className="text-c16 font-inter-700 text-c0f172a">{paymentsContent.recentlyRecordedTitle}</h2>
      {payments.length === 0 ? (
        <p className="text-c14 text-c5b6b80">{paymentsContent.recentlyRecordedNone}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {payments.map((payment) => (
            <li key={payment.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 text-c14 text-c0f172a tabular-nums">
                {paymentsContent.recentlyRecordedItem(formatMoney(payment.amountMinor, payment.currency, locale), formatDateInZone(payment.paidAt, timezone, locale), payment.recordedBy.name)}
              </span>
              <Link href={paymentPage(payment.id)} className="inline-flex min-h-12 shrink-0 items-center px-2 text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
                {paymentsContent.openPayment}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
