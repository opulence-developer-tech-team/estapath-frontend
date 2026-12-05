"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import BuyerCard from "@/components/buyers/BuyerCard";
import { SaleStatusBadge } from "@/components/sales/SaleStatusBadge";
import ButtonLink from "@/components/shared/ButtonLink";
import FormError from "@/components/shared/FormError";
import { useHttp } from "@/hooks/useHttp";
import { useMarket } from "@/hooks/useMarket";
import { SALE_API, newSalePage, salePage } from "@/constants/sale";
import { salesContent } from "@/resources/sales";
import { RootState } from "@/store/redux";
import { PublicSale } from "@/types/sale";
import { formatCalendarDate } from "@/utils/format";
import { formatMoney } from "@/utils/money";
import { HttpMethod, Role } from "@/utils/enum";

// The buyer's sales on their page: one compact row each (unit, status,
// balance, next due), opening the sale. An Owner/Admin records a sale here.
export default function BuyerSalesCard({ buyerId, version }: { buyerId: string; version: number }) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  const { market } = useMarket();
  const { sendHttpRequest, error } = useHttp();
  const [sales, setSales] = useState<PublicSale[] | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: SALE_API.SALES, method: HttpMethod.Get, params: { buyerId } },
      successRes: (res) => setSales(res.data.data.sales as PublicSale[]),
    });
  }, [sendHttpRequest, buyerId, version]);

  const locale = market?.locale;
  return (
    <BuyerCard
      id="buyer-sales"
      title={salesContent.cardTitle}
      aside={isOwner && <ButtonLink href={newSalePage(buyerId)} className="h-10 px-4 text-c14">{salesContent.recordSale}</ButtonLink>}
    >
      <FormError message={error} />
      {sales !== null && sales.length === 0 && <p className="text-c14 text-c5b6b80">{isOwner ? salesContent.noSalesOwner : salesContent.noSalesRep}</p>}
      {sales !== null && sales.length > 0 && (
        <ul className="flex flex-col divide-y divide-ce2e8f0">
          {sales.map((sale) => (
            <li key={sale.id}>
              <Link href={salePage(sale.id)} className="flex min-h-14 items-center justify-between gap-3 py-2.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ce6f0ec">
                <span className="min-w-0">
                  <span className="block truncate text-c16 font-inter-600 text-c1a5c48 underline underline-offset-4">
                    {salesContent.saleTitle(sale.unit.label)} · {sale.estate.name}
                  </span>
                  <span className="block text-c14 tabular-nums text-c334155">
                    {salesContent.balance}: {formatMoney(sale.figures.balanceMinor, sale.currency, locale)}
                    {sale.isActive && sale.figures.nextDueDate && ` · ${salesContent.nextDue} ${formatCalendarDate(sale.figures.nextDueDate, locale)}`}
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
