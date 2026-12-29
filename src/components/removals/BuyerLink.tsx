"use client";

import Link from "@/components/shared/PageLink";
import { useSelector } from "react-redux";
import { buyerPage } from "@/constants/buyer";
import { removedBuyerPage } from "@/constants/removal";
import { removalsContent } from "@/resources/removals";
import { RootState } from "@/store/redux";
import { BuyerRef } from "@/types/shared";
import { Role } from "@/utils/enum";

const LINK = "font-inter-600 text-c1a5c48 underline underline-offset-4";

// The buyer a payment or a sale is about. A removed buyer has no page; an
// Owner/Admin is pointed to the record of the removal (18 §E3).
export default function BuyerLink({ buyer }: { buyer: BuyerRef }) {
  const isOwner = useSelector((state: RootState) => state.auth.user?.role) === Role.OwnerAdmin;
  if (!buyer.isRemoved) {
    return (
      <Link href={buyerPage(buyer.id)} className={LINK}>
        {buyer.name}
      </Link>
    );
  }
  return (
    <span className="flex flex-col">
      {buyer.name}
      {isOwner && (
        <Link href={removedBuyerPage(buyer.id)} className={`inline-flex min-h-12 items-center self-start text-c14 ${LINK}`}>
          {removalsContent.seeRecord}
        </Link>
      )}
    </span>
  );
}
