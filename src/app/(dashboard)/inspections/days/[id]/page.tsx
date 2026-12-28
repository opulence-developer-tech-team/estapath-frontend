import type { Metadata } from "next";
import { Suspense } from "react";
import GroupDayPage from "@/components/groupDays/GroupDayPage";
import { groupDayApi } from "@/constants/groupDay";
import { readOnServer } from "@/lib/serverApi";
import { groupDaysContent } from "@/resources/groupDays";
import { GroupDayData } from "@/types/groupDay";

export const metadata: Metadata = { title: groupDaysContent.title };

interface PageProps {
  params: Promise<{ id: string }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C: read on the web server and streamed in; anything wrong
// falls back to the browser's own read.
export default function Page({ params }: PageProps) {
  return (
    <Suspense fallback={<GroupDayPage pending />}>
      <ServerDay params={params} />
    </Suspense>
  );
}

async function ServerDay({ params }: PageProps) {
  const { id } = await params;
  const initial = OBJECT_ID.test(id) ? await readOnServer<[GroupDayData]>("group-day", [groupDayApi(id)]) : null;
  return <GroupDayPage key={initial?.token} initial={initial} />;
}
