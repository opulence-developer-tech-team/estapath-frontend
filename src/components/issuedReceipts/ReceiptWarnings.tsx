import Link from "@/components/shared/PageLink";
import { paymentReceiptPage } from "@/constants/payment";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { ReceiptToTell } from "@/types/issuedReceipt";

// Buyers holding a receipt that is no longer true (17 §A2): on the payment,
// the buyer and Today, until somebody has told them. Dealt with on the
// receipt's own page.
export default function ReceiptWarnings({ receipts }: { receipts: ReceiptToTell[] }) {
  return (
    <section aria-label={issuedReceiptsContent.warnings} className="rounded-c12 border border-cb42318/30 bg-cfdeceb px-4 py-2">
      <ul className="divide-y divide-cb42318/20">
        {receipts.map(({ id, paymentId, number, buyer }) => (
          <li key={id} className="flex flex-col py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <span className="min-w-0 text-c14 tabular-nums wrap-break-word text-cb42318">{issuedReceiptsContent.holds(buyer.name, number)}</span>
            <Link href={paymentReceiptPage(paymentId)} aria-label={issuedReceiptsContent.openFor(buyer.name, number)} className="inline-flex min-h-12 shrink-0 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
              {issuedReceiptsContent.open}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
