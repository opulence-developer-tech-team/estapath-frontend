import { issuedReceiptFileApi } from "@/constants/payment";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { IssuedReceipt, SendablePaper } from "@/types/issuedReceipt";

/** A receipt, as something to share, send as text or download. */
export const receiptToSend = ({ id, buyer, number, paper }: IssuedReceipt): SendablePaper => ({
  buyer,
  ref: { issuedReceiptId: id },
  headline: `${paper.title} ${number}.`,
  fileUrl: issuedReceiptFileApi(id),
  fileName: issuedReceiptsContent.fileName(number),
  shareLabel: issuedReceiptsContent.share,
  downloadLabel: issuedReceiptsContent.downloadNumber(number),
});
