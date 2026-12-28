"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import BuyerCard from "@/components/buyers/BuyerCard";
import ReceiptDownload from "@/components/issuedReceipts/ReceiptDownload";
import ReceiptPaper from "@/components/issuedReceipts/ReceiptPaper";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { issuedReceiptsApi, paymentPage } from "@/constants/payment";
import { issuedReceiptsContent, STANDING_LABELS, STANDING_TONES } from "@/resources/issuedReceipts";
import { IssuedReceipt, PaymentReceiptsData } from "@/types/issuedReceipt";
import { ServerScreenProps } from "@/types/serverData";
import { ButtonVariant, HttpMethod, LoadingShape, ReceiptReason, ReceiptStanding } from "@/utils/enum";

const Notice = ({ children }: { children: React.ReactNode }) => <p className="text-c16 text-c334155">{children}</p>;

// /payments/[id]/receipt: the receipt we give the buyer for one payment
// (17 Part A): make it, read it, download it, and the earlier ones.
export default function ReceiptPage({ initial, pending }: ServerScreenProps<[PaymentReceiptsData]>) {
  const { id } = useParams<{ id: string }>();
  const server = useServerData(initial);
  const [data, setData] = useState<PaymentReceiptsData | null>(server.first?.[0] ?? null);
  const read = useHttp();
  const make = useHttp();
  const snackbar = useSnackbar();
  useClearOnHide(() => setData(null));

  const { sendHttpRequest } = read;
  const refresh = useCallback(
    () => sendHttpRequest({ requestConfig: { url: issuedReceiptsApi(id), method: HttpMethod.Get }, successRes: (res) => setData(res.data.data as PaymentReceiptsData) }),
    [sendHttpRequest, id]
  );
  useEffect(() => {
    if (pending || server.takeServer()) return;
    refresh();
    // takeServer is this screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, pending]);

  const makeReceipt = (reason?: ReceiptReason) =>
    make.sendHttpRequest({
      requestConfig: { url: issuedReceiptsApi(id), method: HttpMethod.Post, body: reason ? { reason } : {} },
      successRes: (res) => {
        snackbar.show({ message: issuedReceiptsContent.made((res.data.data.receipt as IssuedReceipt).number) });
        refresh();
      },
      onTimeout: refresh,
    });

  const back = (
    <Link href={paymentPage(id)} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
      {issuedReceiptsContent.back}
    </Link>
  );
  const head = (
    <>
      {back}
      <PageHeader title={issuedReceiptsContent.title} description={issuedReceiptsContent.description} />
    </>
  );
  if (!data) {
    return (
      <div data-ui-m>
        {head}
        {read.error ? <FormError message={read.error} /> : <LoadingState message={issuedReceiptsContent.loading} shape={LoadingShape.Card} />}
      </div>
    );
  }

  const { buyer, receipts } = data;
  // This buyer's newest; for a rep whose buyer it no longer is, their own newest.
  const current = buyer ? receipts.find((receipt) => receipt.buyer.id === buyer.id) : receipts[0];
  const earlier = receipts.filter((receipt) => receipt !== current);
  const isWrong = current?.standing === ReceiptStanding.NotValid;
  const button = (label: string, reason?: ReceiptReason, variant = ButtonVariant.Primary) => (
    <Button variant={variant} className="sm:self-start" isLoading={make.isLoading} onClick={() => makeReceipt(reason)}>
      {label}
    </Button>
  );

  return (
    <div data-ui-m>
      {head}
      <div className="flex max-w-2xl flex-col gap-4">
        <FormError message={make.error ?? read.error} />

        {(isWrong || !current) && (
          <section aria-label={issuedReceiptsContent.title} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
            {isWrong && <p className="text-c16 font-inter-600 text-cb42318">{issuedReceiptsContent.notValid(current.number)}</p>}
            {data.canMake ? (
              <>
                <Notice>{isWrong ? issuedReceiptsContent.notValidNew : issuedReceiptsContent.none(buyer?.name ?? "")}</Notice>
                {!isWrong && <p className="text-c14 text-c5b6b80">{issuedReceiptsContent.noneHint}</p>}
                {button(isWrong ? issuedReceiptsContent.makeNew : issuedReceiptsContent.make)}
              </>
            ) : (
              <Notice>{data.why}</Notice>
            )}
          </section>
        )}

        {current && (
          <section aria-label={issuedReceiptsContent.receiptNumber(current.number)} className="flex flex-col gap-4 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge label={STANDING_LABELS[current.standing]} tone={STANDING_TONES[current.standing]} />
              <span className="text-c12 text-c5b6b80">{issuedReceiptsContent.madeBy(current.madeBy)}</span>
            </div>
            {!isWrong && <ReceiptDownload key={current.id} receipt={current} />}
            <ReceiptPaper paper={current.paper} />
            {isWrong && <ReceiptDownload key={current.id} receipt={current} />}
          </section>
        )}

        {data.canNamePlot && (
          <BuyerCard id="receipt-plot" title={issuedReceiptsContent.makeNamePlot}>
            <Notice>{issuedReceiptsContent.namePlot}</Notice>
            {button(issuedReceiptsContent.makeNamePlot, ReceiptReason.NamesPlot, ButtonVariant.Secondary)}
          </BuyerCard>
        )}
        {data.canCorrectName && buyer && (
          <BuyerCard id="receipt-name" title={issuedReceiptsContent.makeNameCorrected}>
            <Notice>{issuedReceiptsContent.nameChanged(buyer.name)}</Notice>
            {button(issuedReceiptsContent.makeNameCorrected, ReceiptReason.NameCorrected, ButtonVariant.Secondary)}
          </BuyerCard>
        )}

        {earlier.length > 0 && (
          <BuyerCard id="receipt-earlier" title={issuedReceiptsContent.earlier}>
            <ul className="flex flex-col divide-y divide-cf1f5f9">
              {earlier.map((receipt) => (
                <li key={receipt.id}>
                  <EarlierReceipt receipt={receipt} />
                </li>
              ))}
            </ul>
          </BuyerCard>
        )}
      </div>
    </div>
  );
}

// An older receipt, folded: its file is fetched only when it is opened.
function EarlierReceipt({ receipt }: { receipt: IssuedReceipt }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <details onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary className="flex min-h-14 cursor-pointer flex-wrap items-center gap-2 py-2 text-c14 font-inter-600 tabular-nums text-c0f172a">
        <span className="min-w-0 break-words">{issuedReceiptsContent.earlierLine(receipt.number, receipt.buyer.name)}</span>
        <StatusBadge label={STANDING_LABELS[receipt.standing]} tone={STANDING_TONES[receipt.standing]} />
      </summary>
      {isOpen && (
        <div className="flex flex-col gap-4 pt-2 pb-4">
          {receipt.replacedBy && <p className="text-c14 tabular-nums text-c334155">{issuedReceiptsContent.replacedBy(receipt.replacedBy)}</p>}
          <ReceiptPaper paper={receipt.paper} />
          <ReceiptDownload receipt={receipt} />
        </div>
      )}
    </details>
  );
}
