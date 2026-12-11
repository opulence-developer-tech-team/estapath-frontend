"use client";

import { useState } from "react";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { importActionApi } from "@/constants/import";
import { importsContent } from "@/resources/imports";
import { ImportDryRunBuyer, ImportPartProps, PublicImport } from "@/types/import";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod } from "@/utils/enum";

// The dry run (09 §6): the real operations, rolled back. Totals as imported
// (only verified payments count, Q51) and once every payment is verified,
// then each buyer, flagged ones first; then Confirm with the totals in words.
export default function TotalsStep({ batch, onChange, onBack }: ImportPartProps & { onBack: () => void }) {
  const { market } = useMarket();
  const confirm = useHttp();
  const again = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  const dryRun = batch.dryRun!;
  const totals = dryRun.totals;
  const money = (minor: number) => formatMoney(minor, batch.currency, market?.locale);

  const checkAgain = () =>
    again.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "dry-run"), method: HttpMethod.Post },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });

  const submit = () => {
    const body = { revision: batch.revision };
    confirm.sendHttpRequest({
      requestConfig: { url: importActionApi(batch.id, "confirm"), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => onChange(res.data.data.batch as PublicImport),
    });
  };

  const rows: [string, string, string][] = [
    [importsContent.totalsRows.buyers, importsContent.buyersLine(totals.buyers, totals.newBuyers, totals.matchedBuyers), importsContent.buyersLine(totals.buyers, totals.newBuyers, totals.matchedBuyers)],
    [importsContent.totalsRows.sales, String(totals.sales), String(totals.sales)],
    [importsContent.totalsRows.payments, importsContent.paymentsLine(totals.payments, totals.verifiedPayments), importsContent.paymentsLine(totals.payments, totals.payments)],
    [importsContent.totalsRows.price, money(totals.priceMinor), money(totals.priceMinor)],
    [importsContent.totalsRows.paid, money(totals.paidAsImportedMinor), money(totals.paidMinor)],
    [importsContent.totalsRows.balance, money(totals.balanceAsImportedMinor), money(totals.balanceMinor)],
    [importsContent.totalsRows.overdue, money(totals.overdueAsImportedMinor), money(totals.overdueMinor)],
    ...(totals.creditMinor > 0 ? [[importsContent.totalsRows.credit, "", money(totals.creditMinor)] as [string, string, string]] : []),
  ];
  const flagged = dryRun.buyers.filter((buyer) => buyer.flagged || buyer.error);
  const rest = dryRun.buyers.filter((buyer) => !buyer.flagged && !buyer.error);

  return (
    <section aria-labelledby="totals-title" className="flex flex-col gap-4">
      <h2 id="totals-title" className="text-title-l font-inter-700 text-c0f172a">
        {importsContent.totalsTitle}
      </h2>
      <p className="max-w-2xl text-c16 text-c334155">{importsContent.totalsDescription}</p>
      {dryRun.stale && (
        <div className="flex flex-col gap-2 rounded-c12 border border-cf3d58a bg-cfff6df p-4">
          <p className="text-c14 text-c7a4a04">{importsContent.totalsStale}</p>
          <Button type="button" onClick={checkAgain} isLoading={again.isLoading} className="self-start">
            {importsContent.checkAgain}
          </Button>
        </div>
      )}
      <div className="overflow-x-auto rounded-c12 border border-ce2e8f0 bg-cffffff shadow-card">
        <table className="w-full text-left text-c14">
          <caption className="sr-only">{importsContent.totalsTitle}</caption>
          <thead className="bg-cf8fafc text-c334155">
            <tr>
              <th scope="col" className="p-3 font-inter-600">
                <span className="sr-only">{importsContent.totalsTitle}</span>
              </th>
              <th scope="col" className="p-3 font-inter-600">
                {importsContent.asImported}
              </th>
              <th scope="col" className="p-3 font-inter-600">
                {importsContent.ifConfirmed}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, now, confirmed]) => (
              <tr key={label} className="border-t border-cf1f5f9">
                <th scope="row" className="p-3 font-inter-500 text-c0f172a">
                  {label}
                </th>
                <td className="p-3 tabular-nums text-c0f172a">{now}</td>
                <td className="p-3 tabular-nums text-c0f172a">{confirmed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {dryRun.errors.length > 0 && (
        <div className="flex flex-col gap-1 rounded-c12 border border-cfdeceb bg-cfdeceb p-4">
          <p className="text-c14 font-inter-600 text-cb42318">{importsContent.errorsTitle}</p>
          <ul className="flex flex-col gap-1">
            {dryRun.errors.map((error) => (
              <li key={error.rowNumber} className="text-c14 text-cb42318">
                {error.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      {flagged.length > 0 && <BuyerList title={importsContent.flagged} buyers={flagged} money={money} locale={market?.locale} />}
      <BuyerList title={importsContent.perBuyer} buyers={rest} money={money} locale={market?.locale} />
      <div className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
        <h3 className="text-c18 font-inter-700 text-c0f172a">{importsContent.confirmTitle}</h3>
        <p className="text-c16 text-c0f172a">{importsContent.confirmLine(totals, money(totals.paidAsImportedMinor), money(totals.balanceAsImportedMinor))}</p>
        <p className="text-c14 text-c5b6b80">{importsContent.confirmHint}</p>
        <FormError message={confirm.error ?? again.error} />
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <Button type="button" onClick={submit} isLoading={confirm.isLoading} disabled={dryRun.stale || !dryRun.ok}>
            {importsContent.confirm}
          </Button>
          <Button type="button" variant={ButtonVariant.Secondary} onClick={onBack}>
            {importsContent.backToReview}
          </Button>
        </div>
      </div>
    </section>
  );
}

function BuyerList({ title, buyers, money, locale }: { title: string; buyers: ImportDryRunBuyer[]; money: (minor: number) => string; locale?: string }) {
  if (buyers.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-c18 font-inter-700 text-c0f172a">{title}</h3>
      <ul className="flex flex-col gap-2">
        {buyers.map((buyer) => (
          <BuyerLine key={buyer.key} buyer={buyer} money={money} locale={locale} />
        ))}
      </ul>
    </section>
  );
}

function BuyerLine({ buyer, money, locale }: { buyer: ImportDryRunBuyer; money: (minor: number) => string; locale?: string }) {
  const [open, setOpen] = useState(false);
  const figures: [string, number][] = [
    [importsContent.columns.price, buyer.priceMinor],
    [importsContent.columns.paid, buyer.paidMinor],
    [importsContent.columns.balance, buyer.balanceMinor],
    [importsContent.columns.overdue, buyer.overdueMinor],
    ...(buyer.creditMinor > 0 ? [[importsContent.totalsRows.credit, buyer.creditMinor] as [string, number]] : []),
  ];
  return (
    <li className="flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cffffff p-4">
      <p className="text-c16 font-inter-600 text-c0f172a">
        {buyer.name}
        {buyer.phoneE164 && <span className="font-inter-400 text-c5b6b80"> · {buyer.phoneE164}</span>}
        {buyer.existingBuyerId && <span className="font-inter-400 text-c5b6b80"> · {importsContent.matched}</span>}
      </p>
      <p className="text-c14 text-c5b6b80">{buyer.sales.map((sale) => sale.unitLabel).join(", ")}</p>
      {buyer.error && <p className="text-c14 text-cb42318">{buyer.error}</p>}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-c14 sm:grid-cols-5">
        {figures.map(([label, minor]) => (
          <div key={label}>
            <dt className="text-c5b6b80">{label}</dt>
            <dd className="tabular-nums text-c0f172a">{money(minor)}</dd>
          </div>
        ))}
      </dl>
      {buyer.sales.some((sale) => sale.instalments.length > 0) && (
        <>
          <button type="button" onClick={() => setOpen((was) => !was)} aria-expanded={open} className="min-h-11 self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
            {open ? importsContent.hideSchedule : importsContent.schedule}
          </button>
          {open &&
            buyer.sales.map((sale) => (
              <ul key={sale.unitLabel} aria-label={sale.unitLabel} className="flex flex-col gap-1 text-c14">
                {sale.instalments.map((instalment) => (
                  <li key={instalment.dueDate} className="flex justify-between gap-2 border-b border-cf1f5f9 py-1">
                    <span>
                      {sale.unitLabel} · {importsContent.dueOn(formatCalendarDate(instalment.dueDate, locale))}
                    </span>
                    <span className="tabular-nums">
                      {money(instalment.paidMinor)} / {money(instalment.amountDueMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
        </>
      )}
    </li>
  );
}
