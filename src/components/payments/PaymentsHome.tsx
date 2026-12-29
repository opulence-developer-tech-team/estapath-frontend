"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import PaymentSummary from "@/components/payments/PaymentSummary";
import VerifyItem from "@/components/payments/VerifyItem";
import ButtonLink from "@/components/shared/ButtonLink";
import EmptyState from "@/components/shared/EmptyState";
import FormError from "@/components/shared/FormError";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useHttp } from "@/hooks/useHttp";
import { useHydrated } from "@/hooks/useHydrated";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { useMarket } from "@/hooks/useMarket";
import { usePermission } from "@/hooks/usePermission";
import { ROUTES } from "@/constants/auth";
import { PAYMENT_API, recordPaymentPage } from "@/constants/payment";
import { PAYMENT_LIST_LABELS, paymentsContent } from "@/resources/payments";
import { RootState } from "@/store/redux";
import { MarketAnswer } from "@/types/estate";
import { PaymentListPage, PublicPayment } from "@/types/payment";
import { ServerScreenProps } from "@/types/serverData";
import { cn } from "@/lib/utils";
import { HttpMethod, PaymentList, Permission, IconName } from "@/utils/enum";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import Fab from "@/components/shell/Fab";

// /payments: the verification queue (oldest first) and the unmatched list,
// as two tabs. Whoever may record payments has Record a payment here.
// Doc 10 §8: the web server usually read the list and the market already
// (`initial`), for the first paint only; `pending`: still on the way.
export default function PaymentsHome({ initial, pending }: ServerScreenProps<[PaymentListPage, MarketAnswer]>) {
  const params = useSearchParams();
  const canVerify = usePermission(Permission.VerifyPayments);
  const canRecord = usePermission(Permission.RecordPayments);
  const lists = [...(canVerify ? [PaymentList.Verification] : []), ...(canRecord ? [PaymentList.Unmatched] : [])];
  const asked = params.get("list") as PaymentList | null;
  const list = asked && lists.includes(asked) ? asked : lists[0];
  const timezone = useSelector((state: RootState) => state.auth.organization?.timezone) ?? "UTC";
  const hydrated = useHydrated();
  const server = useServerData(initial);
  // The server's list is used only if it is the one this page shows (an
  // address naming a list the user can't open shows their first one).
  const serverList = server.first && server.first[0].list === list ? server.first[0] : null;
  const { market } = useMarket(server.first?.[1].market, pending);
  const { sendHttpRequest, error } = useHttp();
  const [data, setData] = useState<PaymentListPage | null>(serverList);
  useClearOnHide(() => setData(null));
  // Messages belong to the tab they were given on. A stale one: someone
  // else decided first; their outcome stands and the queue reloads.
  const [message, setMessage] = useState<{ list: PaymentList; stale?: string } | null>(null);
  // UI-M: a decision is confirmed in a snackbar.
  const snackbar = useSnackbar();

  const load = useCallback(() => {
    if (!list) return;
    sendHttpRequest({
      requestConfig: { url: PAYMENT_API.PAYMENTS, method: HttpMethod.Get, params: { list } },
      successRes: (res) => setData({ ...(res.data.data as PaymentListPage), list }),
    });
  }, [sendHttpRequest, list]);

  // The server's list is used once; a tab change, a decision's reload or the
  // screen shown again reads in the browser as before.
  useEffect(() => {
    if (pending || (server.takeServer() && serverList)) return;
    load();
    // server and serverList are this mount's own; they never change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, pending]);

  // The server's answer is on its way: the heading and loading only (React
  // shows a streamed answer a moment after it arrives; links here would
  // briefly be on the page twice).
  if (pending) {
    return (
      <>
        <PageHeader title={paymentsContent.title} description={paymentsContent.description} />
        <LoadingState message={paymentsContent.loading} />
      </>
    );
  }
  if (!list) return <FormError message={paymentsContent.noAccess} />;
  const current = data?.list === list ? data : null;
  const shown = message?.list === list ? message : null;

  const decided = (payment: PublicPayment, text: string) => {
    setMessage(null);
    snackbar.show({ message: text });
    setData((was) => (was ? { ...was, payments: was.payments.filter((row) => row.id !== payment.id), total: was.total - 1 } : was));
  };

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader title={paymentsContent.title} description={paymentsContent.description} />
        {canRecord && (
          <ButtonLink href={recordPaymentPage()} className="hidden sm:inline-flex sm:shrink-0">
            {paymentsContent.record}
          </ButtonLink>
        )}
      </div>
      {lists.length > 1 && (
        <nav aria-label={paymentsContent.title} className="mb-4 flex gap-1 border-b border-ce2e8f0">
          {lists.map((value) => (
            <Link
              key={value}
              href={`${ROUTES.PAYMENTS}?list=${value}`}
              aria-current={value === list ? "page" : undefined}
              className={cn(
                "inline-flex h-11 items-center border-b-2 px-3 text-c14 hover:text-c0f172a",
                value === list ? "border-c1a5c48 font-inter-600 text-c1a5c48" : "border-transparent font-inter-500 text-c5b6b80"
              )}
            >
              {PAYMENT_LIST_LABELS[value]}
            </Link>
          ))}
        </nav>
      )}
      {/* Doc 10 §8: on screen before the scripts run; every control here waits for them. */}
      <fieldset disabled={!hydrated} className="contents">
      <div className="flex flex-col gap-3">
        <p className="text-c14 text-c5b6b80">{list === PaymentList.Verification ? paymentsContent.queueHint : paymentsContent.unmatchedHint}</p>
        <FormError message={shown?.stale ?? null} />
        {!current || !market ? (
          error ? <FormError message={error} /> : <LoadingState message={paymentsContent.loading} />
        ) : current.payments.length === 0 ? (
          <EmptyState message={list === PaymentList.Verification ? paymentsContent.queueEmpty : paymentsContent.unmatchedEmpty} />
        ) : (
          <>
            {current.total > current.payments.length && <p className="text-c14 tabular-nums text-c5b6b80">{paymentsContent.showingOf(current.payments.length, current.total)}</p>}
            <ul aria-label={PAYMENT_LIST_LABELS[list]} className="flex flex-col gap-3">
              {current.payments.map((payment) =>
                list === PaymentList.Verification ? (
                  <VerifyItem key={payment.id} payment={payment} timezone={timezone} locale={market.locale} onDecided={decided} onStale={(text) => {
                      setMessage({ list, stale: text });
                      load();
                    }}
                  />
                ) : (
                  <li key={payment.id} className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card">
                    <PaymentSummary payment={payment} timezone={timezone} locale={market.locale} />
                  </li>
                )
              )}
            </ul>
          </>
        )}
      </div>
      </fieldset>
      {/* UI-M: Record a payment is the FAB on phones, the header button from 640 px. */}
      {canRecord && <Fab href={recordPaymentPage()} label={paymentsContent.record} icon={IconName.Money} />}
    </>
  );
}
