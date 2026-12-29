"use client";

import { SubmitEvent, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useRouter } from "next/navigation";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { useSale } from "@/hooks/useSale";
import { SALE_API, saleCancelApi, salePage } from "@/constants/sale";
import { LOST_REASON_LABELS, STAGE_LABELS } from "@/resources/buyers";
import { salesContent } from "@/resources/sales";
import { PublicSale } from "@/types/sale";
import { formText } from "@/utils/auth";
import { formatMoney } from "@/utils/money";
import { BuyerStage, ButtonVariant, CancelBuyerStage, HttpMethod, LostReason, LoadingShape } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { salesCardContent } from "@/resources/salesCard";

const STAGE_CHOICES = [
  { value: CancelBuyerStage.Negotiation, label: STAGE_LABELS[BuyerStage.Negotiation] },
  { value: CancelBuyerStage.Lost, label: STAGE_LABELS[BuyerStage.Lost] },
];

// /sales/[id]/cancel: an Owner/Admin cancels a sale with a reason. If it is
// the buyer's only active sale, they choose where the buyer goes:
// Negotiation, or Lost with a reason.
export default function CancelSaleForm() {
  const router = useRouter();
  const { data, error } = useSale();
  const { market } = useMarket();
  const { sendHttpRequest: sendOthersRequest, error: othersError } = useHttp();
  const cancel = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [onlySale, setOnlySale] = useState<boolean | null>(null);
  const [stage, setStage] = useState(CancelBuyerStage.Negotiation);
  const [formError, setFormError] = useState<string | null>(null);

  // A removed buyer goes nowhere: nothing is asked about them.
  const isRemoved = Boolean(data?.sale.buyer.isRemoved);
  const buyerId = isRemoved ? undefined : data?.sale.buyer.id;
  const saleId = data?.sale.id;
  useEffect(() => {
    if (!buyerId) return;
    sendOthersRequest({
      requestConfig: { url: SALE_API.SALES, method: HttpMethod.Get, params: { buyerId } },
      successRes: (res) => setOnlySale((res.data.data.sales as PublicSale[]).filter((row) => row.isActive && row.id !== saleId).length === 0),
    });
  }, [sendOthersRequest, buyerId, saleId]);

  if (!data || !market || (onlySale === null && !isRemoved)) {
    const failed = error ?? othersError;
    return failed ? <FormError message={failed} /> : <LoadingState message={salesContent.loadingSale} shape={LoadingShape.Form} />;
  }
  const { sale } = data;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const reason = formText(form, "reason");
    const lostReason = formText(form, "lostReason");
    const lost = onlySale && stage === CancelBuyerStage.Lost;
    const problem = !reason ? salesContent.needReason : lost && !lostReason ? salesContent.needLostReason : null;
    setFormError(problem);
    if (problem) return;
    const body = { reason, ...(onlySale && { buyerStage: stage }), ...(lost && { lostReason }) };
    cancel.sendHttpRequest({
      requestConfig: { url: saleCancelApi(sale.id), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: () => router.push(salePage(sale.id)),
    });
  };

  return (
    <>
      <Link href={salePage(sale.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {salesContent.back(salesCardContent.saleTitle(sale.unit.label))}
      </Link>
      <PageHeader title={salesContent.cancelTitle} description={salesContent.cancelDescription} />
      <form onSubmit={handleSubmit} aria-label={salesContent.cancelTitle} className="flex max-w-2xl flex-col gap-5 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
        <FormError message={formError ?? cancel.error} />
        <p className="text-c16 text-c0f172a">
          {salesCardContent.saleTitle(sale.unit.label)} · {sale.estate.name} · {sale.buyer.name}
        </p>
        {sale.figures.paidMinor > 0 && <p className="text-c14 tabular-nums text-c334155">{salesContent.moneyOnCancelled(formatMoney(sale.figures.paidMinor, sale.currency, market.locale))}</p>}
        <TextArea label={salesContent.cancelReason} placeholder={placeholders.cancelSaleReason} name="reason" maxLength={500} rows={3} required />
        {onlySale && (
          <>
            <Select label={salesContent.buyerGoesTo} name="buyerStage" value={stage} onChange={(event) => setStage(event.target.value as CancelBuyerStage)} options={STAGE_CHOICES} />
            <p className="-mt-3 text-c14 text-c5b6b80">{salesContent.buyerStageHint}</p>
            {stage === CancelBuyerStage.Lost && (
              <Select
                label={salesContent.lostReason}
                name="lostReason"
                defaultValue=""
                options={[{ value: "", label: salesContent.chooseReason }, ...Object.values(LostReason).map((value) => ({ value, label: LOST_REASON_LABELS[value] }))]}
              />
            )}
          </>
        )}
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="submit" variant={ButtonVariant.Danger} isLoading={cancel.isLoading}>
            {salesContent.confirmCancel}
          </Button>
          <Button variant={ButtonVariant.Secondary} onClick={() => router.push(salePage(sale.id))}>
            {salesContent.keepSale}
          </Button>
        </div>
      </form>
    </>
  );
}
