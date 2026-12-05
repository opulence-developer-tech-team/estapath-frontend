"use client";

import { useSearchParams } from "next/navigation";
import BuyersPanel from "@/components/buyers/BuyersPanel";
import { BUYER_QUERY_KEYS } from "@/constants/buyer";
import { BuyerStage } from "@/utils/enum";

// The buyers list opened from a link (the dashboard): ?stage= and
// ?enquiredFrom= set its first filters. A new address starts afresh.
export default function BuyersFromQuery() {
  const params = useSearchParams();
  const stageParam = params.get(BUYER_QUERY_KEYS.STAGE);
  const sinceParam = params.get(BUYER_QUERY_KEYS.ENQUIRED_FROM);
  const stage = Object.values(BuyerStage).find((value) => value === stageParam);
  const since = sinceParam && !Number.isNaN(Date.parse(sinceParam)) ? new Date(sinceParam).toISOString() : undefined;

  return <BuyersPanel key={`${stage ?? ""}|${since ?? ""}`} initialStage={stage} enquiredFrom={since} />;
}
