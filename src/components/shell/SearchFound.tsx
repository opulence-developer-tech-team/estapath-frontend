"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import { useHttp } from "@/hooks/useHttp";
import { SEARCH_API, SEARCH_DEBOUNCE_MS, SEARCH_MIN_LENGTH } from "@/constants/search";
import { buyerPage } from "@/constants/buyer";
import { salePage } from "@/constants/sale";
import { paymentPage, paymentReceiptPage } from "@/constants/payment";
import { FOUND_STANDING, searchContent } from "@/resources/search";
import { STAGE_LABELS } from "@/resources/buyers";
import { PAYMENT_STATUS_LABELS } from "@/resources/payments";
import { SearchFoundProps, SearchResults } from "@/types/search";
import { formatMoney } from "@/utils/money";
import { HttpMethod } from "@/utils/enum";
import { RootState } from "@/store/redux";

const RESULT = "flex min-h-12 flex-col justify-center rounded-c12 px-4 py-2 text-left hover:bg-cf1f5f9 focus-visible:bg-cf1f5f9";

// What the search found. It comes when somebody first uses the search (18
// Part A3): its labels are most of the buyers' and payments' words, which no
// other page needs to wait for. Searched once typing pauses; only the answer
// to the latest request is shown (an older one arriving late is dropped).
export default function SearchFound({ text, onChoose }: SearchFoundProps) {
  const { sendHttpRequest, error } = useHttp();
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  // The answer and the text it was for: results show only while that is
  // still the text in the field.
  const [answer, setAnswer] = useState<{ q: string; results: SearchResults | null } | null>(null);
  const latest = useRef(0);
  const ready = text.length >= SEARCH_MIN_LENGTH;
  const results = ready && answer?.q === text ? answer.results : null;
  const searching = ready && answer?.q !== text;
  // The phone formatter and its 29 KB of phone data load once someone
  // searches (Part B), not with every page; until then a number shows as stored.
  const [formatPhone, setFormatPhone] = useState<((e164?: string) => string) | null>(null);
  useEffect(() => {
    if (ready && !formatPhone) void import("@/utils/phone").then((module) => setFormatPhone(() => module.formatPhone));
  }, [ready, formatPhone]);

  useEffect(() => {
    // Every change makes any request in flight out of date.
    const request = ++latest.current;
    if (!ready) return;
    const timer = window.setTimeout(() => {
      sendHttpRequest({
        requestConfig: { url: SEARCH_API.SEARCH, method: HttpMethod.Get, params: { q: text } },
        successRes: (res) => {
          if (request === latest.current) setAnswer({ q: text, results: res.data.data as SearchResults });
        },
        errorRes: () => {
          if (request === latest.current) setAnswer({ q: text, results: null });
          return true;
        },
      });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, ready, sendHttpRequest]);

  const count = results ? results.buyers.length + results.sales.length + results.payments.length + results.receipts.length : 0;
  const status = !ready ? (text ? searchContent.tooShort : searchContent.hint) : searching ? searchContent.searching : error ? error : (results?.note ?? (count === 0 ? searchContent.noResults(text) : null));

  const group = (title: string, items: { key: string; href: string; title: string; line?: string }[]) =>
    items.length > 0 && (
      <section aria-label={title} className="flex flex-col">
        <h3 className="px-4 pt-2 pb-1 text-label-l font-inter-600 text-c5b6b80">{title}</h3>
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.key}>
              <Link href={item.href} data-search-result onClick={onChoose} className={RESULT}>
                <span className="truncate text-body-l font-inter-600 text-c0f172a">{item.title}</span>
                {item.line && <span className="truncate text-body-m text-c5b6b80">{item.line}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <>
      <p role="status" className="sr-only">
        {ready && !searching && results ? searchContent.found(count) : ""}
      </p>
      {status && <p className="px-4 py-3 text-body-m text-c5b6b80">{status}</p>}
      {ready && !searching && results && (
        <>
          {group(
            searchContent.receipts,
            results.receipts.map((receipt) => ({
              key: receipt.id,
              href: paymentReceiptPage(receipt.paymentId, receipt.id),
              title: receipt.number,
              line: [receipt.buyer.name, formatMoney(receipt.amountMinor, receipt.currency, locale), FOUND_STANDING[receipt.standing]].join(" · "),
            }))
          )}
          {group(
            searchContent.buyers,
            results.buyers.map((buyer) => ({
              key: buyer.id,
              href: buyerPage(buyer.id),
              title: buyer.name,
              line: [buyer.phoneE164 && (formatPhone ? formatPhone(buyer.phoneE164) : buyer.phoneE164), STAGE_LABELS[buyer.stage]].filter(Boolean).join(" · "),
            }))
          )}
          {group(
            searchContent.sales,
            results.sales.map((sale) => ({
              key: sale.id,
              href: salePage(sale.id),
              title: sale.unitLabel,
              line: [sale.buyer.name, !sale.isActive && searchContent.cancelledSale].filter(Boolean).join(" · "),
            }))
          )}
          {group(
            searchContent.payments,
            results.payments.map((payment) => ({
              key: payment.id,
              href: paymentPage(payment.id),
              title: formatMoney(payment.amountMinor, payment.currency, locale),
              line: [payment.senderName, payment.reference, PAYMENT_STATUS_LABELS[payment.status]].filter(Boolean).join(" · "),
            }))
          )}
        </>
      )}
    </>
  );
}
