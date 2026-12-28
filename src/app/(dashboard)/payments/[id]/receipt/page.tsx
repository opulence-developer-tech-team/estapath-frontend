import type { Metadata } from "next";
import { Suspense } from "react";
import ReceiptPage from "@/components/issuedReceipts/ReceiptPage";
import { issuedReceiptsApi } from "@/constants/payment";
import { readOnServer } from "@/lib/serverApi";
import { PaymentReceiptsData } from "@/types/issuedReceipt";
import { issuedReceiptsContent } from "@/resources/issuedReceipts";

export const metadata: Metadata = { title: issuedReceiptsContent.title };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C, as the sale page: read on the web server and streamed
// in; anything wrong falls back to the browser's own read.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<ReceiptPage pending />}>
      <ServerReceipt params={params} />
    </Suspense>
  );
}

async function ServerReceipt({ params }: PageProps) {
  const { id } = await params;
  const initial = OBJECT_ID.test(id) ? await readOnServer<[PaymentReceiptsData]>("receipt", [issuedReceiptsApi(id)]) : null;
  return <ReceiptPage key={initial?.token} initial={initial} />;
}
