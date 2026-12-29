"use client";

import { SubmitEvent, useState } from "react";
import BuyerCard from "@/components/buyers/BuyerCard";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import Select from "@/components/shared/Select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useHttp } from "@/hooks/useHttp";
import { salePositionApi } from "@/constants/payment";
import { HISTORY_VIEW_HINTS, HISTORY_VIEW_LABELS, paymentsContent } from "@/resources/payments";
import { salesContent } from "@/resources/sales";
import { PublicSale } from "@/types/sale";
import { SalePosition } from "@/types/payment";
import { formText } from "@/utils/auth";
import { addMonthsToDate, formatCalendarDate, todayInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { BadgeTone, ButtonVariant, HistoryView, HttpMethod, InstalmentState } from "@/utils/enum";
import { cardDescriptions } from "@/resources/cards";
import { INSTALMENT_STATE_LABELS, salesCardContent } from "@/resources/salesCard";

// "View as of a date": where the sale stood at the end of a past day, as
// corrected since (the true position) or as recorded then (what the books
// said). Only the latest request's answer is shown.
// `now`: when the sale was read, so "today" (the date field's limit) is the
// same in the web server's HTML and on the phone (doc 10 §8.11).
export default function SaleAsOf({ sale, timezone, locale, now }: { sale: PublicSale; timezone: string; locale: string; now?: number | null }) {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [position, setPosition] = useState<SalePosition | null>(null);
  const [view, setView] = useState(HistoryView.AsCorrected);
  const today = todayInZone(timezone, now ? new Date(now) : undefined);
  const money = (minor: number) => formatMoney(minor, sale.currency, locale);

  const show = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const asOf = formText(new FormData(event.currentTarget), "asOf");
    if (!asOf) return;
    setPosition(null);
    sendHttpRequest({
      requestConfig: { url: salePositionApi(sale.id), method: HttpMethod.Get, params: { asOf, view } },
      successRes: (res) => setPosition(res.data.data.position as SalePosition),
    });
  };

  const state = (row: SalePosition["instalments"][number]) =>
    row.owedMinor <= 0 ? InstalmentState.Paid : row.isOverdue ? InstalmentState.Overdue : row.paidMinor > 0 ? InstalmentState.PartPaid : InstalmentState.Upcoming;
  const TONE: Record<InstalmentState, BadgeTone> = {
    [InstalmentState.Paid]: BadgeTone.Good,
    [InstalmentState.PartPaid]: BadgeTone.Pending,
    [InstalmentState.Overdue]: BadgeTone.Overdue,
    [InstalmentState.Upcoming]: BadgeTone.Neutral,
  };

  return (
    <BuyerCard id="sale-as-of" title={paymentsContent.asOfTitle} description={cardDescriptions.asOf}>
      <form onSubmit={show} aria-label={paymentsContent.asOfTitle} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
        <Input label={paymentsContent.asOfDate} name="asOf" type="date" max={today} defaultValue={addMonthsToDate(today, -1) < sale.saleDate ? today : addMonthsToDate(today, -1)} className="tabular-nums" required />
        <Select
          label={paymentsContent.asOfView}
          name="view"
          value={view}
          onChange={(event) => setView(event.target.value as HistoryView)}
          options={Object.values(HistoryView).map((value) => ({ value, label: HISTORY_VIEW_LABELS[value] }))}
        />
        <Button type="submit" isLoading={isLoading}>
          {paymentsContent.asOfShow}
        </Button>
      </form>
      <p className="text-c14 text-c5b6b80">{HISTORY_VIEW_HINTS[view]}</p>
      <FormError message={error} />
      {position && (
        <section aria-label={paymentsContent.asOfHeading(formatCalendarDate(position.asOf, locale), HISTORY_VIEW_LABELS[position.view])} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3">
          <h3 className="text-c14 font-inter-700 text-c0f172a">{paymentsContent.asOfHeading(formatCalendarDate(position.asOf, locale), HISTORY_VIEW_LABELS[position.view])}</h3>
          <dl className="grid grid-cols-2 gap-2 text-c14 sm:grid-cols-4">
            {[
              [salesContent.paid, money(position.paidMinor)],
              [salesCardContent.balance, money(position.balanceMinor)],
              [salesContent.overdue, money(position.overdueMinor)],
              [salesContent.credit, money(position.creditMinor)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-c12 font-inter-600 text-c334155">{label}</dt>
                <dd className="font-inter-700 tabular-nums text-c0f172a">{value}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col divide-y divide-ce2e8f0">
            {position.instalments.map((row) => (
              <li key={row.instalmentId} className="flex flex-wrap items-center justify-between gap-2 py-2 text-c14">
                <span className="text-c0f172a">
                  {row.sequence === 0 ? salesCardContent.deposit : salesCardContent.instalment(row.sequence)} · <span className="tabular-nums text-c5b6b80">{formatCalendarDate(row.dueDate, locale)}</span>
                </span>
                <span className="flex items-center gap-2 tabular-nums">
                  {salesContent.paidOf(money(row.paidMinor), money(row.amountDueMinor))}
                  <StatusBadge label={INSTALMENT_STATE_LABELS[state(row)]} tone={TONE[state(row)]} />
                </span>
              </li>
            ))}
          </ul>
          <Button variant={ButtonVariant.Secondary} className="sm:self-start" onClick={() => setPosition(null)}>
            {paymentsContent.asOfClear}
          </Button>
        </section>
      )}
    </BuyerCard>
  );
}
