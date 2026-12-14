import type { Metadata } from "next";
import { Suspense } from "react";
import HomePanel from "@/components/dashboard/HomePanel";
import { readOnServer, renderedAt } from "@/lib/serverApi";
import { DASHBOARD_API } from "@/constants/dashboard";
import { DashboardSummary } from "@/types/dashboard";

export const metadata: Metadata = { title: "Home" };

// Doc 10 §8 design C: the summary is read on the web server and streamed in
// with the page; until it arrives the heading and skeleton show. If the
// server can't read it, HomePanel reads it in the browser as before.
export default function Page() {
  return (
    <Suspense fallback={<HomePanel pending />}>
      <ServerHome />
    </Suspense>
  );
}

async function ServerHome() {
  const initial = await readOnServer<[DashboardSummary]>("dashboard", [DASHBOARD_API.SUMMARY]);
  // Keyed by the read: Next keeps a left screen mounted (Activity), so on an
  // in-app tap the new answer would otherwise reach the kept screen, which
  // used its first answer already and would read again in the browser.
  // Back reuses Next's kept answer (same key, same screen): it reads in the
  // browser, as before (§8.11 B).
  return <HomePanel key={initial?.token} initial={initial} now={renderedAt()} />;
}
