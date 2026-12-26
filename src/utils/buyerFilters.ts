import { BUYER_API, BUYER_PAGE_SIZE, BUYER_QUERY_KEYS } from "@/constants/buyer";
import { repFrom } from "@/constants/today";
import { BuyerFilters } from "@/types/buyer";
import { BuyerStage } from "@/utils/enum";

// The buyers list's first filters from its address (the dashboard's links:
// ?stage= and ?enquiredFrom=). Used by the page on the web server and by
// the list in the browser, so both ask the API for the same first page.
export const buyerFilters = (get: (key: string) => string | null | undefined): BuyerFilters => {
  const stageParam = get(BUYER_QUERY_KEYS.STAGE);
  const sinceParam = get(BUYER_QUERY_KEYS.ENQUIRED_FROM);
  const repId = repFrom(get(BUYER_QUERY_KEYS.REP));
  const noRep = !repId && get(BUYER_QUERY_KEYS.NO_REP) === "1";
  const imported = get(BUYER_QUERY_KEYS.IMPORTED) === "1";
  return {
    ...((repId || noRep || imported) && { who: { ...(repId && { repId }), ...(noRep && { noRep }), ...(imported && { imported }) } }),
    stage: Object.values(BuyerStage).find((value) => value === stageParam),
    since: sinceParam && !Number.isNaN(Date.parse(sinceParam)) ? new Date(sinceParam).toISOString() : undefined,
  };
};

// The first page's query, as the list sends it (BuyersPanel's load).
export const firstPageParams = ({ stage, since, who }: BuyerFilters) => ({
  limit: BUYER_PAGE_SIZE,
  ...(stage && { stage }),
  ...(since && { enquiredFrom: since }),
  ...(who?.repId && { assignedUserId: who.repId }),
  ...(who?.noRep && { unassigned: true }),
  ...(who?.imported && { imported: true }),
});

// The same first page as an API path, for the web server's read.
export const firstPagePath = (filters: BuyerFilters) =>
  `${BUYER_API.BUYERS}?${new URLSearchParams(Object.entries(firstPageParams(filters)).map(([key, value]) => [key, String(value)])).toString()}`;
