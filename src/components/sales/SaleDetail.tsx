"use client";

import { useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import ScheduleList from "@/components/sales/ScheduleList";
import SaleAsOf from "@/components/payments/SaleAsOf";
import SalePayments from "@/components/payments/SalePayments";
import { SaleStatusBadge } from "@/components/sales/SaleStatusBadge";
import Button from "@/components/shared/Button";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { useIdempotencyKey } from "@/hooks/useIdempotencyKey";
import { useMarket } from "@/hooks/useMarket";
import { useSale } from "@/hooks/useSale";
import BuyerLink from "@/components/removals/BuyerLink";
import { buyerPage, buyerStatementPage } from "@/constants/buyer";
import { ROUTES } from "@/constants/auth";
import { saleApplyUnappliedApi, saleCancelPage, saleMoveMoneyPage, salePlanChangePage } from "@/constants/sale";
import { saleRefundPage } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { removalsContent } from "@/resources/removals";
import { salesContent } from "@/resources/sales";
import { RootState } from "@/store/redux";
import { MarketAnswer } from "@/types/estate";
import { SaleDetailData, SalePaymentsAnswer } from "@/types/sale";
import { ServerScreenProps } from "@/types/serverData";
import { cn } from "@/lib/utils";
import { formatCalendarDate, formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { ButtonVariant, HttpMethod, Role, LoadingShape } from "@/utils/enum";
import { cardDescriptions } from "@/resources/cards";
import { salesCardContent } from "@/resources/salesCard";
import { useSnackbar } from "@/components/shell/SnackbarProvider";

// One figure: a label and an amount, with an optional line under it.
const Figure = ({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "overdue" }) => (
  <div className={cn("rounded-c12 border p-3", tone === "overdue" ? "border-cbe123c/30 bg-cfff1f2" : "border-ce2e8f0 bg-cffffff")}>
    <p className={cn("text-c12 font-inter-600", tone === "overdue" ? "text-cbe123c" : "text-c334155")}>{label}</p>
    <p className={cn("mt-0.5 text-c18 font-inter-700 tabular-nums", tone === "overdue" ? "text-cbe123c" : "text-c0f172a")}>{value}</p>
    {note && <p className={cn("text-c12 tabular-nums", tone === "overdue" ? "text-cbe123c" : "text-c5b6b80")}>{note}</p>}
  </div>
);

// /sales/[id]: where a sale stands. The figures first (paid, balance,
// overdue, next due, credit), then the schedule with each instalment's
// state. An Owner/Admin may apply the buyer's unapplied money, change the
// plan or cancel the sale.
// Doc 10 §8: the web server usually read the sale, its payments and the
// market already (`initial`), for the first paint only; `pending`: still on
// the way.
export default function SaleDetail({ initial, pending }: ServerScreenProps<[SaleDetailData, SalePaymentsAnswer, MarketAnswer]>) {
  const server = useServerData(initial);
  const { data, setData, error } = useSale(server.first?.[0], server.takeServer, pending);
  const { market } = useMarket(server.first?.[2].market, pending);
  // The server's payments, for SalePayments' first render; gone once hidden.
  const [serverPayments, setServerPayments] = useState(server.first?.[1].payments ?? null);
  useClearOnHide(() => {
    setData(null);
    setServerPayments(null);
  });
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const apply = useHttp();
  const idempotencyHeaders = useIdempotencyKey();
  // UI-M: a success is a snackbar, not a notice in the page.
  const snackbar = useSnackbar();
  // Bumped when money moves here, so the payments list reloads.
  const [version, setVersion] = useState(0);
  // Streamed in before the scripts run (doc 10 §8): every control on it
  // waits for them (a fieldset disables them all).
  const hydrated = useHydrated();

  if (!data || !market) return error ? <FormError message={error} /> : <LoadingState message={salesContent.loadingSale} shape={LoadingShape.Detail} />;
  const { sale, unappliedMinor } = data;
  const locale = market.locale;
  const money = (minor: number) => formatMoney(minor, sale.currency, locale);
  const date = (value: string) => formatCalendarDate(value, locale);
  const { figures } = sale;

  const applyUnapplied = () => {
    const body = { expectedMinor: unappliedMinor };
    apply.sendHttpRequest({
      requestConfig: { url: saleApplyUnappliedApi(sale.id), method: HttpMethod.Post, body, headers: idempotencyHeaders(body) },
      successRes: (res) => {
        const next = res.data.data as SaleDetailData;
        setData(next);
        setVersion((was) => was + 1);
        snackbar.show({ message: salesContent.applied(money(next.appliedMinor ?? 0)) });
      },
    });
  };

  return (
    <>
      <Link href={sale.buyer.isRemoved ? ROUTES.COLLECTIONS : buyerPage(sale.buyer.id)} className="mb-3 inline-flex min-h-11 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {salesContent.back(sale.buyer.isRemoved ? salesContent.collections : sale.buyer.name)}
      </Link>
      <header className="mb-5 flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-c24 font-inter-700 tracking-tight text-c0f172a">{salesCardContent.saleTitle(sale.unit.label)}</h1>
          <SaleStatusBadge status={sale.status} />
        </div>
        <p className="text-c16 text-c334155">
          {sale.estate.name} · {sale.buyer.name}
        </p>
        {sale.unit.details && <p className="text-c14 text-c334155 wrap-break-word">{sale.unit.details}</p>}
        <p className="text-c14 tabular-nums text-c5b6b80">
          {salesContent.soldOn(date(sale.saleDate))} · {salesContent.planLine(sale.plan.name)}
        </p>
      </header>

      <fieldset disabled={!hydrated} className="contents">
      <div className="flex flex-col gap-4">
        <FormError message={apply.error} />

        {sale.buyer.isRemoved && (
          <section className="flex flex-col gap-1 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4 text-c14 text-c334155">
            {figures.balanceMinor > 0 && <p>{removalsContent.owesAgain}</p>}
            <BuyerLink buyer={sale.buyer} />
          </section>
        )}

        {!sale.isActive && sale.cancelledAt && (
          <section className="rounded-c12 border border-ce2e8f0 bg-cf8fafc p-4 text-c14 text-c334155">
            <p className="font-inter-600 text-c0f172a">{salesContent.cancelledOn(formatDateInZone(sale.cancelledAt, timezone, locale))}</p>
            {sale.cancelReason && <p>{salesContent.reason(sale.cancelReason)}</p>}
            {figures.paidMinor > 0 && <p className="tabular-nums">{salesContent.moneyOnCancelled(money(figures.paidMinor))}</p>}
          </section>
        )}

        {/* The refund step: after a cancellation with money paid, or a plan
            change that left credit. */}
        {isOwner && ((!sale.isActive && figures.paidMinor > 0) || figures.creditMinor > 0) && (
          <section aria-label={paymentsContent.refundStepLink} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <p className="text-c14 tabular-nums text-c0f172a">
              {!sale.isActive ? paymentsContent.refundStep(money(figures.paidMinor)) : paymentsContent.refundStepCredit(money(figures.creditMinor))}
            </p>
            <ButtonLink href={saleRefundPage(sale.id)} variant={ButtonVariant.Secondary} className="sm:shrink-0">
              {paymentsContent.refundStepLink}
            </ButtonLink>
          </section>
        )}

        {isOwner && sale.isActive && unappliedMinor > 0 && (
          <section aria-label={salesContent.unappliedOffer(money(unappliedMinor))} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
            <p className="text-c14 tabular-nums text-c0f172a">{salesContent.unappliedOffer(money(unappliedMinor))}</p>
            <Button className="sm:shrink-0" isLoading={apply.isLoading} onClick={applyUnapplied}>
              {salesContent.applyUnapplied(money(unappliedMinor))}
            </Button>
          </section>
        )}

        <section aria-labelledby="sale-figures" className="flex flex-col gap-3">
          <h2 id="sale-figures" className="sr-only">
            {salesContent.figuresTitle}
          </h2>
          {/* Three to a row at most: six beside the sidebar left ₦1,079,166.66 wider than its card (P4-S5). */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Figure label={salesContent.priceLabel} value={money(sale.priceMinor)} />
            <Figure label={salesContent.paid} value={money(figures.paidMinor)} note={cardDescriptions.salePaid} />
            <Figure label={salesCardContent.balance} value={money(figures.balanceMinor)} note={cardDescriptions.saleBalance} />
            <Figure
              label={salesContent.overdue}
              value={money(figures.overdueMinor)}
              note={figures.overdueSince ? salesContent.overdueSince(date(figures.overdueSince)) : undefined}
              tone={figures.overdueMinor > 0 ? "overdue" : undefined}
            />
            <Figure
              label={salesCardContent.nextDue}
              value={figures.nextDueMinor !== undefined ? money(figures.nextDueMinor) : "—"}
              note={figures.nextDueDate ? date(figures.nextDueDate) : salesContent.nothingDue}
            />
            {figures.creditMinor > 0 && <Figure label={salesContent.credit} value={money(figures.creditMinor)} note={salesContent.creditHint} />}
          </div>
        </section>

        <BuyerCard id="sale-schedule" title={salesContent.scheduleTitle}>
          <ScheduleList instalments={sale.instalments} currency={sale.currency} locale={locale} />
        </BuyerCard>

        <SalePayments sale={sale} timezone={timezone} locale={locale} version={version} initial={serverPayments} />

        <SaleAsOf sale={sale} timezone={timezone} locale={locale} now={server.readAt} />
        <Link href={buyerStatementPage(sale.buyer.id)} className="inline-flex min-h-12 items-center self-start text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
          {salesContent.statement}
        </Link>

        {sale.isActive &&
          (isOwner ? (
            <div className="grid grid-cols-1 gap-2 sm:flex">
              <ButtonLink href={salePlanChangePage(sale.id)} variant={ButtonVariant.Secondary}>
                {salesContent.changePlan}
              </ButtonLink>
              {sale.instalments.some((row) => row.paidMinor > 0) && (
                <ButtonLink href={saleMoveMoneyPage(sale.id)} variant={ButtonVariant.Secondary}>
                  {salesContent.moveMoney}
                </ButtonLink>
              )}
              <ButtonLink href={saleCancelPage(sale.id)} variant={ButtonVariant.Danger}>
                {salesContent.cancelSale}
              </ButtonLink>
            </div>
          ) : (
            <p className="text-c14 text-c5b6b80">{salesContent.ownerOnly}</p>
          ))}
      </div>
      </fieldset>
    </>
  );
}
