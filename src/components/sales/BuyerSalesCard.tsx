"use client";

import { useEffect, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import { SaleStatusBadge } from "@/components/sales/SaleStatusBadge";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import { SkeletonFrame, SkeletonText } from "@/components/shared/Skeleton";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { paymentPage } from "@/constants/payment";
import { SALE_API, newSalePage, salePage } from "@/constants/sale";
import { sharedContent } from "@/resources/shared";
import { RootState } from "@/store/redux";
import { BuyerSalesCardProps, BuyerSalesData } from "@/types/sale";
import { formatCalendarDate, formatDateInZone } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { HttpMethod, Role } from "@/utils/enum";
import { salesCardAbout, salesCardContent } from "@/resources/salesCard";

// The buyer's sales on their page: one compact row each (unit, status,
// balance, next due), opening the sale. An Owner/Admin records a sale here.
// Money held on the buyer with no sale (Q23) shows above them, linked to the
// payments holding it; only an Owner/Admin is offered a sale to apply it to.
// offerRecordSale: false when the page already offers Record a sale as its
// main action (UI-M: the header button or the FAB), so it isn't shown twice.
// Doc 10 §8: `initial` and `initialMarket` are what the web server read with
// the page, used on this mount's first render only.
export default function BuyerSalesCard({ buyerId, version, offerRecordSale = true, initial, initialMarket }: BuyerSalesCardProps) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const organization = useSelector((state: RootState) => state.auth.organization);
  const { market } = useMarket(initialMarket);
  const { sendHttpRequest, error } = useHttp();
  const [data, setData] = useState<BuyerSalesData | null>(initial ?? null);
  const fromServer = useRef(Boolean(initial));

  useEffect(() => {
    if (fromServer.current) {
      fromServer.current = false;
      return;
    }
    sendHttpRequest({
      requestConfig: { url: SALE_API.SALES, method: HttpMethod.Get, params: { buyerId } },
      successRes: (res) => setData(res.data.data as BuyerSalesData),
    });
  }, [sendHttpRequest, buyerId, version]);

  const locale = market?.locale;
  const sales = data?.sales ?? null;
  const money = (minor: number, currency: string) => formatMoney(minor, currency, locale);
  const currency = organization?.currency;
  return (
    <BuyerCard
      id="buyer-sales"
      title={salesCardContent.cardTitle}
      aside={isOwner && offerRecordSale && <ButtonLink href={newSalePage(buyerId)} className="h-10 px-4 text-c14">{salesCardContent.recordSale}</ButtonLink>}
    >
      <FormError message={error} />
      {data && currency && data.unappliedMinor > 0 && (
        <section
          aria-label={salesCardContent.heldOnBuyer(money(data.unappliedMinor, currency))}
          className="mb-3 flex flex-col gap-2 rounded-c12 border border-ce2e8f0 bg-cf8fafc p-3"
        >
          <p className="text-c14 font-inter-600 tabular-nums text-c0f172a">{salesCardContent.heldOnBuyer(money(data.unappliedMinor, currency))}</p>
          <p className="text-body-s text-c5b6b80">{salesCardAbout.heldOnBuyer}</p>
          <ul className="flex flex-col gap-1">
            {data.heldPayments.map((row) => (
              <li key={row.id}>
                <Link href={paymentPage(row.id)} className="inline-flex min-h-11 items-center text-c14 tabular-nums text-c1a5c48 underline underline-offset-4">
                  {salesCardContent.heldPayment(money(row.unappliedMinor, currency), formatDateInZone(row.paidAt, organization?.timezone, locale))}
                </Link>
              </li>
            ))}
          </ul>
          <p className="text-c14 text-c5b6b80">{isOwner ? salesCardContent.heldOwnerHint : salesCardContent.heldRepHint}</p>
          {isOwner && (
            <ButtonLink href={newSalePage(buyerId)} className="h-10 px-4 text-c14 sm:self-start">
              {salesCardContent.heldRecordSale}
            </ButtonLink>
          )}
        </section>
      )}
      {/* UI-M: the card's shape while its sales load, not a bare title. */}
      {sales === null && !error && (
        <SkeletonFrame label={sharedContent.loading}>
          <div className="flex flex-col gap-2">
            <SkeletonText />
            <SkeletonText className="w-1/2" />
          </div>
        </SkeletonFrame>
      )}
      {sales !== null && sales.length === 0 && <p className="text-c14 text-c5b6b80">{isOwner ? salesCardContent.noSalesOwner : salesCardContent.noSalesRep}</p>}
      {sales !== null && sales.length > 0 && (
        <ul className="flex flex-col divide-y divide-ce2e8f0">
          {sales.map((sale) => (
            <li key={sale.id}>
              <Link href={salePage(sale.id)} className="flex min-h-14 items-center justify-between gap-3 py-2.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec">
                <span className="min-w-0">
                  <span className="block truncate text-c16 font-inter-600 text-c1a5c48 underline underline-offset-4">
                    {salesCardContent.saleTitle(sale.unit.label)} · {sale.estate.name}
                  </span>
                  <span className="block text-c14 tabular-nums text-c334155">
                    {salesCardContent.balance}: {formatMoney(sale.figures.balanceMinor, sale.currency, locale)}
                    {sale.isActive && sale.figures.nextDueDate && ` · ${salesCardContent.nextDue} ${formatCalendarDate(sale.figures.nextDueDate, locale)}`}
                  </span>
                </span>
                <SaleStatusBadge status={sale.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BuyerCard>
  );
}
