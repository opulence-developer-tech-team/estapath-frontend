"use client";

import { useRouter } from "next/navigation";
import ReceiptReader from "@/components/payments/ReceiptReader";
import { usePermission } from "@/hooks/usePermission";
import { recordPaymentPage } from "@/constants/payment";
import { receiptHandoverKey } from "@/constants/receipt";
import { ReceiptHandover } from "@/types/receipt";
import { Permission } from "@/utils/enum";

// 5c on the buyer page: tap "Read a receipt", choose the photo, and the
// record form opens filled in for this buyer; "Record payment" is the
// second tap. The read goes to the form through this tab's storage.
export default function BuyerReceiptCard({ buyerId }: { buyerId: string }) {
  const router = useRouter();
  const canRecord = usePermission(Permission.RecordPayments);
  if (!canRecord) return null;
  return (
    <ReceiptReader
      compact
      buyerId={buyerId}
      onRead={(read, upload) => {
        const handover: ReceiptHandover = { read, upload };
        sessionStorage.setItem(receiptHandoverKey(read.suggestionId), JSON.stringify(handover));
        router.push(recordPaymentPage({ buyerId, read: read.suggestionId }));
      }}
    />
  );
}
