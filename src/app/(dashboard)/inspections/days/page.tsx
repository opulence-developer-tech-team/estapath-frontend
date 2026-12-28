import type { Metadata } from "next";
import { Suspense } from "react";
import GroupDaysPage from "@/components/groupDays/GroupDaysPage";
import { GROUP_DAYS_API } from "@/constants/groupDay";
import { readOnServer } from "@/lib/serverApi";
import { groupDaysContent } from "@/resources/groupDays";
import { GroupDaysData } from "@/types/groupDay";

export const metadata: Metadata = { title: groupDaysContent.title };

interface PageProps {
  searchParams: Promise<{ estateId?: string | string[] }>;
}

const OBJECT_ID = /^[a-f0-9]{24}$/;

// Doc 10 §8 design C: read on the web server and streamed in; anything wrong
// falls back to the browser's own read. From an estate, only its days.
export default function Page({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<GroupDaysPage pending />}>
      <ServerDays searchParams={searchParams} />
    </Suspense>
  );
}

async function ServerDays({ searchParams }: PageProps) {
  const asked = (await searchParams).estateId;
  const estateId = typeof asked === "string" && OBJECT_ID.test(asked) ? asked : undefined;
  const initial = await readOnServer<[GroupDaysData]>("group-days", [estateId ? `${GROUP_DAYS_API}?estateId=${estateId}` : GROUP_DAYS_API]);
  return <GroupDaysPage key={initial?.token} initial={initial} estateId={estateId} />;
}
