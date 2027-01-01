import type { Metadata } from "next";
import { Suspense } from "react";
import HomePanel from "@/components/dashboard/HomePanel";
import { readOnServer, readSession, renderedAt } from "@/lib/serverApi";
import { DASHBOARD_API } from "@/constants/dashboard";
import { CHECKLIST_PARAM, SETUP_API } from "@/constants/setup";
import { DashboardSummary, HomeData } from "@/types/dashboard";
import { ServerData } from "@/types/serverData";
import { SetupAnswer } from "@/types/setup";
import { Role } from "@/utils/enum";

export const metadata: Metadata = { title: "Home" };

// Doc 10 §8 design C: the summary is read on the web server and streamed in
// with the page; until it arrives the heading and skeleton show. If the
// server can't read it, HomePanel reads it in the browser as before.
interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<HomePanel pending />}>
      <ServerHome searchParams={searchParams} />
    </Suspense>
  );
}

// Doc 19 §B: only an Owner whose company is still setting up, and who hasn't
// hidden the checklist, has it read, beside the figures. The account is the
// frame's own read, shared within this request.
const readChecklist = async (opened: boolean) => {
  const { user, organization } = (await readSession())?.data ?? {};
  if (user?.role !== Role.OwnerAdmin || !organization?.settingUp || (user.checklistHidden && !opened)) return null;
  return readOnServer<[SetupAnswer]>("checklist", [SETUP_API]);
};

async function ServerHome({ searchParams }: PageProps) {
  const opened = Boolean((await searchParams)[CHECKLIST_PARAM]);
  const [home, checklist] = await Promise.all([readOnServer<[DashboardSummary]>("dashboard", [DASHBOARD_API.SUMMARY]), readChecklist(opened)]);
  const initial: ServerData<HomeData> | null = home && { ...home, data: [home.data[0], checklist?.data[0] ?? null] };
  // Keyed by the read: Next keeps a left screen mounted (Activity), so on an
  // in-app tap the new answer would otherwise reach the kept screen, which
  // used its first answer already and would read again in the browser.
  // Back reuses Next's kept answer (same key, same screen): it reads in the
  // browser, as before (§8.11 B).
  return <HomePanel key={initial?.token} initial={initial} now={renderedAt()} openChecklist={opened} />;
}
