"use client";

import { SubmitEvent, useEffect, useRef, useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import TextArea from "@/components/shared/TextArea";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { BUYER_API } from "@/constants/buyer";
import { SALE_API } from "@/constants/sale";
import { MATCH_SEARCH_LIMIT, paymentActionApi } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { BuyerSummary } from "@/types/buyer";
import { PaymentDetailData, PublicPayment } from "@/types/payment";
import { PublicSale } from "@/types/sale";
import { formText } from "@/utils/auth";
import { formatPhone } from "@/utils/format";
import { ButtonVariant, HttpMethod } from "@/utils/enum";
import { placeholders } from "@/resources/placeholders";
import { usePhoneExample } from "@/hooks/usePhoneExample";

// Match a payment to a buyer and (optionally) one of their active sales.
// Moving one that is already matched names the match it replaces and says
// why (Owner/Admin).
export default function MatchForm({ payment, onSaved, onCancel }: { payment: PublicPayment; onSaved: (data: PaymentDetailData, message: string) => void; onCancel: () => void }) {
  const phoneExample = usePhoneExample();
  const { sendHttpRequest: searchBuyers, error: searchError } = useHttp();
  const { sendHttpRequest: loadSales, error: salesError } = useHttp();
  const save = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; buyers: BuyerSummary[] } | null>(null);
  const [buyer, setBuyer] = useState<BuyerSummary | null>(null);
  const [buyerSales, setBuyerSales] = useState<{ buyerId: string; sales: PublicSale[] } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const moving = Boolean(payment.currentMatchEventId);
  const latest = useRef(0);

  // Search as they type (after two letters); only the latest answer shows.
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    const request = ++latest.current;
    const timer = setTimeout(
      () =>
        searchBuyers({
          requestConfig: { url: BUYER_API.BUYERS, method: HttpMethod.Get, params: { search: text, limit: MATCH_SEARCH_LIMIT } },
          successRes: (res) => {
            if (request === latest.current) setResults({ query: text, buyers: res.data.data.buyers as BuyerSummary[] });
          },
        }),
      250
    );
    return () => clearTimeout(timer);
  }, [searchBuyers, query]);

  useEffect(() => {
    if (!buyer) return;
    loadSales({
      requestConfig: { url: SALE_API.SALES, method: HttpMethod.Get, params: { buyerId: buyer.id } },
      successRes: (res) => setBuyerSales({ buyerId: buyer.id, sales: (res.data.data.sales as PublicSale[]).filter((sale) => sale.isActive) }),
    });
  }, [loadSales, buyer]);

  // Only answers for what is on screen now.
  const found = results && results.query === query.trim() ? results.buyers : null;
  const sales = buyer && buyerSales?.buyerId === buyer.id ? buyerSales.sales : null;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!buyer) return;
    const form = new FormData(event.currentTarget);
    const reason = formText(form, "reason");
    if (moving && !reason) return setFormError(paymentsContent.needReason);
    setFormError(null);
    const saleId = formText(form, "saleId");
    const body = { buyerId: buyer.id, ...(saleId && { saleId }), ...(moving && { supersedesEventId: payment.currentMatchEventId, reason }) };
    save.sendHttpRequest({
      requestConfig: { url: paymentActionApi(payment.id, "match"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => onSaved(res.data.data as PaymentDetailData, moving ? paymentsContent.moved : paymentsContent.matched),
    });
  };

  const title = moving ? paymentsContent.rematch : paymentsContent.match;
  return (
    <form onSubmit={handleSubmit} aria-label={title} className="flex flex-col gap-4" noValidate>
      <FormError message={formError ?? save.error ?? searchError ?? salesError} />
      {buyer ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3">
          <p className="text-c14 font-inter-600 text-c0f172a">{paymentsContent.chosenBuyer(buyer.name)}</p>
          <Button variant={ButtonVariant.Secondary} onClick={() => setBuyer(null)}>
            {paymentsContent.changeBuyer}
          </Button>
        </div>
      ) : (
        <>
          <Input label={paymentsContent.findBuyer} placeholder={placeholders.buyerSearch(phoneExample)} name="buyerSearch" value={query} onChange={(event) => setQuery(event.target.value)} hint={paymentsContent.findBuyerHint} autoComplete="off" />
          {found && found.length === 0 && <p className="text-c14 text-c5b6b80">{paymentsContent.noBuyersFound}</p>}
          {found && found.length > 0 && (
            <ul aria-label={paymentsContent.findBuyer} className="flex flex-col gap-1">
              {found.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setBuyer(row)}
                    aria-label={paymentsContent.chooseBuyer(row.name)}
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff px-3 text-left text-c14 hover:bg-cf8fafc"
                  >
                    <span className="font-inter-600 text-c0f172a">{row.name}</span>
                    <span className="tabular-nums text-c5b6b80">{formatPhone(row.phoneE164)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {buyer && sales && (
        <Select
          label={paymentsContent.saleChoice}
          name="saleId"
          defaultValue={sales.length === 1 ? sales[0].id : ""}
          options={[{ value: "", label: paymentsContent.noSaleChoice }, ...sales.map((sale) => ({ value: sale.id, label: paymentsContent.saleOption(sale.unit.label, sale.estate.name) }))]}
        />
      )}
      {moving && <TextArea label={paymentsContent.rematchReason} placeholder={placeholders.rematchReason} name="reason" rows={2} maxLength={500} required />}
      <div className="grid grid-cols-1 gap-2 sm:flex">
        <Button type="submit" isLoading={save.isLoading} disabled={!buyer || !sales}>
          {paymentsContent.saveMatch}
        </Button>
        <Button variant={ButtonVariant.Secondary} onClick={onCancel}>
          {paymentsContent.cancel}
        </Button>
      </div>
    </form>
  );
}
