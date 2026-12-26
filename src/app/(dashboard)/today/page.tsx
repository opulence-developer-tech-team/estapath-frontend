import type { Metadata } from "next";
import { Suspense } from "react";
import TodayScreen from "@/components/today/TodayScreen";
import { readOnServer, renderedAt } from "@/lib/serverApi";
import { TODAY_QUERY, repFrom, todayListPath } from "@/constants/today";
import { DailyList } from "@/types/today";

export const metadata: Metadata = { title: "Today" };

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

// Doc 10 §8 design C: the list is worked out while the page is on its way
// and streamed in with it. If the server can't read it, TodayScreen reads it
// in the browser as before.
export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<TodayScreen pending />}>
      <ServerToday searchParams={searchParams} />
    </Suspense>
  );
}

async function ServerToday({ searchParams }: PageProps) {
  const value = (await searchParams)[TODAY_QUERY.REP];
  const repId = repFrom(Array.isArray(value) ? value[0] : value);
  const initial = await readOnServer<[DailyList]>("today", [todayListPath(repId)]);
  // Keyed by the read and by whose list (see the dashboard page).
  return <TodayScreen key={`${repId ?? "mine"}|${initial?.token ?? ""}`} initial={initial} now={renderedAt()} />;
}
