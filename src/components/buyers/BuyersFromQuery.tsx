"use client";

import { useSearchParams } from "next/navigation";
import BuyersPanel from "@/components/buyers/BuyersPanel";
import { BuyerPage } from "@/types/buyer";
import { ServerScreenProps } from "@/types/serverData";
import { buyerFilters } from "@/utils/buyerFilters";

// The buyers list opened from a link (the dashboard): ?stage= and
// ?enquiredFrom= set its first filters. A new address starts afresh.
// Doc 10 §8: `initial` is the web server's first page for these filters.
export default function BuyersFromQuery({ initial, pending }: ServerScreenProps<[BuyerPage]>) {
  const params = useSearchParams();
  const { stage, since, who } = buyerFilters((key) => params.get(key));

  return <BuyersPanel key={`${stage ?? ""}|${since ?? ""}|${JSON.stringify(who ?? null)}`} initialStage={stage} enquiredFrom={since} who={who} initial={initial} pending={pending} />;
}
