import type { Metadata } from "next";
import { Suspense } from "react";
import SaleDetail from "@/components/sales/SaleDetail";
import { readOnServer } from "@/lib/serverApi";
import { ESTATE_API } from "@/constants/estate";
import { salePaymentsApi } from "@/constants/payment";
import { saleApi } from "@/constants/sale";
import { MarketAnswer } from "@/types/estate";
import { SaleDetailData, SalePaymentsAnswer } from "@/types/sale";

export const metadata: Metadata = { title: "Sale" };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C: the sale, its payments and the market are read on the
// web server and streamed in with the page; all or none (one failing, the
// browser reads them all, as before). A sale of another company, or one a
// rep may not see, gets the API's not-found, which falls back to the
// browser's read and its "not found", as today.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<SaleDetail pending />}>
      <ServerSale params={params} />
    </Suspense>
  );
}

async function ServerSale({ params }: PageProps) {
  const { id } = await params;
  // Not an id: nothing to read on the server; the browser says what it says today.
  const initial = OBJECT_ID.test(id) ? await readOnServer<[SaleDetailData, SalePaymentsAnswer, MarketAnswer]>("sale", [saleApi(id), salePaymentsApi(id), ESTATE_API.MARKET]) : null;
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <SaleDetail key={initial?.token} initial={initial} />;
}
