import type { Metadata } from "next";
import { Suspense } from "react";
import BuyersFromQuery from "@/components/buyers/BuyersFromQuery";
import { readOnServer } from "@/lib/serverApi";
import { BuyerPage } from "@/types/buyer";
import { buyerFilters, firstPagePath } from "@/utils/buyerFilters";

export const metadata: Metadata = { title: "Buyers" };

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Doc 10 §8 design C: the first page of buyers, for the filters in the
// address, is read on the web server and streamed in with the page. Search,
// chips and "Show more" read in the browser as before; so does the list
// when the server can't read it.
export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<BuyersFromQuery pending />}>
      <ServerBuyers searchParams={searchParams} />
    </Suspense>
  );
}

async function ServerBuyers({ searchParams }: PageProps) {
  const params = await searchParams;
  const filters = buyerFilters((key) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  });
  const initial = await readOnServer<[BuyerPage]>("buyers", [firstPagePath(filters)]);
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <BuyersFromQuery key={initial?.token} initial={initial} />;
}
