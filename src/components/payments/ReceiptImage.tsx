import PrivatePhoto from "@/components/shared/PrivatePhoto";
import { receiptApi } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";

// The photo of a receipt a buyer sent.
export default function ReceiptImage({ id, className, link = true }: { id: string; className?: string; link?: boolean }) {
  return (
    <PrivatePhoto
      url={receiptApi(id)}
      alt={paymentsContent.receiptAlt}
      loading={paymentsContent.receiptLoading}
      failed={paymentsContent.receiptFailed}
      className={className}
      openLabel={link ? paymentsContent.openReceipt : undefined}
    />
  );
}
