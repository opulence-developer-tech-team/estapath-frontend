"use client";

import { KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import Icon from "@/components/shared/Icon";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { cn } from "@/lib/utils";
import { SEARCH_API, SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/constants/search";
import { buyerPage } from "@/constants/buyer";
import { salePage } from "@/constants/sale";
import { paymentPage, paymentReceiptPage } from "@/constants/payment";
import { FOUND_STANDING, searchContent } from "@/resources/search";
import { STAGE_LABELS } from "@/resources/buyers";
import { PAYMENT_STATUS_LABELS } from "@/resources/payments";
import { SearchPanelProps, SearchResults } from "@/types/search";
import { formatMoney } from "@/utils/money";
import { HttpMethod, IconName } from "@/utils/enum";
import { RootState } from "@/store/redux";

const RESULT = "flex min-h-12 flex-col justify-center rounded-c12 px-4 py-2 text-left hover:bg-cf1f5f9 focus-visible:bg-cf1f5f9";

// UI-M F: one search for buyers, sales, payments and receipts. Searched once typing
// pauses; only the answer to the latest request is shown (an older one
// arriving late is dropped). Down arrow moves from the field into the
// results, up and down move between them, Escape goes back to the field.
export default function SearchPanel({ onChoose, inDialog }: SearchPanelProps) {
  const { sendHttpRequest, error } = useHttp();
  const locale = useSelector((state: RootState) => state.auth.organization?.locale);
  const [q, setQ] = useState("");
  // Doc 10 §8: the frame arrives before the scripts; typing then would be lost.
  const hydrated = useHydrated();
  // The answer and the text it was for: results show only while that is
  // still the text in the field.
  const [answer, setAnswer] = useState<{ q: string; results: SearchResults | null } | null>(null);
  const [open, setOpen] = useState(false);
  const latest = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const listId = useId();
  const text = q.trim();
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

  const links = () => Array.from(root.current?.querySelectorAll<HTMLAnchorElement>("[data-search-result]") ?? []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = links();
    const index = items.indexOf(document.activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      items[Math.min(index + 1, items.length - 1)].focus();
    } else if (event.key === "ArrowUp" && index >= 0) {
      event.preventDefault();
      if (index === 0) field.current?.focus();
      else items[index - 1].focus();
    } else if (event.key === "Escape" && !inDialog) {
      // In the dialog, Escape closes the dialog itself.
      if (index >= 0) field.current?.focus();
      else setOpen(false);
    }
  };

  const choose = () => {
    setOpen(false);
    setQ("");
    onChoose?.();
  };

  const count = results ? results.buyers.length + results.sales.length + results.payments.length + results.receipts.length : 0;
  const showPanel = inDialog || (open && text.length > 0);
  const status = !ready ? (text ? searchContent.tooShort : searchContent.hint) : searching ? searchContent.searching : error ? error : (results?.note ?? (count === 0 ? searchContent.noResults(text) : null));

  const group = (title: string, items: { key: string; href: string; title: string; line?: string }[]) =>
    items.length > 0 && (
      <section aria-label={title} className="flex flex-col">
        <h3 className="px-4 pt-2 pb-1 text-label-l font-inter-600 text-c5b6b80">{title}</h3>
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.key}>
              <Link href={item.href} data-search-result onClick={choose} className={RESULT}>
                <span className="truncate text-body-l font-inter-600 text-c0f172a">{item.title}</span>
                {item.line && <span className="truncate text-body-m text-c5b6b80">{item.line}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <div
      ref={root}
      role="search"
      onKeyDown={onKeyDown}
      onFocus={() => setOpen(true)}
      onBlur={(event) => !root.current?.contains(event.relatedTarget as Node) && setOpen(false)}
      className={cn("relative", inDialog && "flex min-h-0 flex-1 flex-col")}
    >
      <label className="relative block">
        <span className="sr-only">{searchContent.label}</span>
        <Icon name={IconName.Search} className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-c5b6b80" />
        <input
          ref={field}
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          maxLength={SEARCH_MAX_LENGTH}
          placeholder={searchContent.placeholder}
          aria-controls={listId}
          autoComplete="off"
          enterKeyHint="search"
          disabled={!hydrated}
          className="h-12 w-full rounded-full border border-ce2e8f0 bg-cf8fafc pr-4 pl-12 text-body-l text-c0f172a outline-none transition-colors placeholder:text-c5b6b80 focus:border-c1a5c48 focus:bg-cffffff focus:ring-4 focus:ring-ce6f0ec"
        />
      </label>
      <div
        id={listId}
        hidden={!showPanel}
        className={cn(
          "flex flex-col gap-1 overflow-y-auto",
          inDialog ? "min-h-0 flex-1 pt-4" : "absolute top-full right-0 left-0 z-40 mt-2 max-h-[70dvh] rounded-c16 border border-ce2e8f0 bg-cffffff p-2 shadow-raised"
        )}
      >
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
      </div>
    </div>
  );
}
