import Link from "@/components/shared/PageLink";
import PaymentStatusBadge from "@/components/payments/PaymentStatusBadge";
import StatusBadge from "@/components/shared/StatusBadge";
import { paymentPage } from "@/constants/payment";
import { methodLabel, paymentsContent } from "@/resources/payments";
import { PublicPayment } from "@/types/payment";
import { formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { BadgeTone } from "@/utils/enum";

// A payment in a list: amount and status, then who, when and how. The
// amount links to the payment's page.
export default function PaymentSummary({ payment, timezone, locale, headingLevel = 3 }: { payment: PublicPayment; timezone: string; locale: string; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const who = [payment.buyer?.name ?? paymentsContent.noBuyer, payment.sale && paymentsContent.forSale(payment.sale.unitLabel)].filter(Boolean).join(" · ");
  const how = [payment.importCode && paymentsContent.imported(payment.importCode), methodLabel(payment.method), payment.reference, payment.sender.name && paymentsContent.from(payment.sender.name)].filter(Boolean).join(" · ");
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <Heading className="text-c16 font-inter-700 tabular-nums text-c0f172a">
          <Link href={paymentPage(payment.id)} className="underline-offset-4 hover:underline">
            {formatMoney(payment.amountMinor, payment.currency, locale)}
          </Link>
        </Heading>
        <PaymentStatusBadge status={payment.status} />
        {payment.possibleDuplicates.length > 0 && <StatusBadge label={paymentsContent.possibleDuplicate} tone={BadgeTone.Overdue} />}
      </div>
      <p className="truncate text-c14 text-c0f172a">{who}</p>
      <p className="truncate text-c14 text-c5b6b80">{how}</p>
      <p className="text-c12 tabular-nums text-c5b6b80">
        {paymentsContent.paidOn(formatDateInZone(payment.paidAt, timezone, locale))} · {paymentsContent.recordedBy(payment.recordedBy.name)}
      </p>
    </div>
  );
}
