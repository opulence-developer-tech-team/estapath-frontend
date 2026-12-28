"use client";

import Button from "@/components/shared/Button";
import { saveFile, useReceiptFile } from "@/hooks/useReceiptFile";
import { issuedReceiptFileApi } from "@/constants/payment";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { IssuedReceipt } from "@/types/issuedReceipt";
import { ButtonVariant } from "@/utils/enum";

// Download, off until the file is on the phone.
export default function ReceiptDownload({ receipt }: { receipt: IssuedReceipt }) {
  const { file, failed, retry } = useReceiptFile(issuedReceiptFileApi(receipt.id), issuedReceiptsContent.fileName(receipt.number));
  if (failed) {
    return (
      <div role="alert" className="flex flex-col gap-2">
        <p className="text-c14 text-cb42318">{issuedReceiptsContent.fileFailed}</p>
        <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={retry}>
          {issuedReceiptsContent.tryAgain}
        </Button>
      </div>
    );
  }
  return (
    <Button variant={ButtonVariant.Secondary} className="sm:self-start" disabled={!file} aria-label={file ? issuedReceiptsContent.downloadNumber(receipt.number) : undefined} onClick={() => file && saveFile(file)}>
      {file ? issuedReceiptsContent.download : issuedReceiptsContent.preparing}
    </Button>
  );
}
