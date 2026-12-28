import type { Metadata } from "next";
import { Suspense } from "react";
import StatementPage from "@/components/statements/StatementPage";
import { buyerStatementApi } from "@/constants/buyer";
import { readOnServer } from "@/lib/serverApi";
import { statementsContent } from "@/resources/statements";
import { StatementData } from "@/types/statement";

export const metadata: Metadata = { title: statementsContent.title };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C: read on the web server and streamed in; anything wrong
// falls back to the browser's own read.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<StatementPage pending />}>
      <ServerStatement params={params} />
    </Suspense>
  );
}

async function ServerStatement({ params }: PageProps) {
  const { id } = await params;
  const initial = OBJECT_ID.test(id) ? await readOnServer<[StatementData]>("statement", [buyerStatementApi(id)]) : null;
  return <StatementPage key={initial?.token} initial={initial} />;
}
