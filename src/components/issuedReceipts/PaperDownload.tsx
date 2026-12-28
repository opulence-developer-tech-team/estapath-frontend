"use client";

import Button from "@/components/shared/Button";
import { saveFile, useReceiptFile } from "@/hooks/useReceiptFile";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";
import { SendablePaper } from "@/types/issuedReceipt";
import { ButtonVariant } from "@/utils/enum";

interface PaperDownloadProps {
  paper: SendablePaper;
  // The file, when the screen around it has it already.
  loaded?: ReturnType<typeof useReceiptFile>;
  variant?: ButtonVariant;
}

// Download, off until the file is on the phone.
export default function PaperDownload({ paper, loaded, variant = ButtonVariant.Secondary }: PaperDownloadProps) {
  const own = useReceiptFile(loaded ? null : paper.fileUrl, paper.fileName);
  const { file, failed, retry } = loaded ?? own;
  if (failed) {
    return (
      <div role="alert" className="flex w-full flex-col gap-2">
        <p className="text-c14 text-cb42318">{issuedReceiptsContent.fileFailed}</p>
        <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={retry}>
          {issuedReceiptsContent.tryAgain}
        </Button>
      </div>
    );
  }
  return (
    <Button variant={variant} className="sm:self-start" disabled={!file} aria-label={file ? paper.downloadLabel : undefined} onClick={() => file && saveFile(file)}>
      {file ? issuedReceiptsContent.download : issuedReceiptsContent.preparing}
    </Button>
  );
}
