import type { Metadata } from "next";
import { Suspense } from "react";
import PaymentsHome from "@/components/payments/PaymentsHome";
import { readOnServer } from "@/lib/serverApi";
import { ESTATE_API } from "@/constants/estate";
import { PAYMENT_API } from "@/constants/payment";
import { MarketAnswer } from "@/types/estate";
import { PaymentListPage } from "@/types/payment";
import { PaymentList } from "@/utils/enum";

export const metadata: Metadata = { title: "Payments" };

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Doc 10 §8 design C: the list in the address (or, with none, the one the
// page opens on: the API chooses it by the user's permissions) and the
// market are read on the web server and streamed in with the page. Receipt
// images, decisions and the other tab read in the browser as before.
export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<PaymentsHome pending />}>
      <ServerPayments searchParams={searchParams} />
    </Suspense>
  );
}

async function ServerPayments({ searchParams }: PageProps) {
  const asked = (await searchParams).list;
  const list = Object.values(PaymentList).find((value) => value === asked);
  const initial = await readOnServer<[PaymentListPage, MarketAnswer]>("payments", [list ? `${PAYMENT_API.PAYMENTS}?list=${list}` : PAYMENT_API.PAYMENTS, ESTATE_API.MARKET]);
  // Keyed by the read: an in-app tap's new answer mounts a new screen (see the dashboard page).
  return <PaymentsHome key={initial?.token} initial={initial} />;
}
