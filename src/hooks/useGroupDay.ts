"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { groupDayApi } from "@/constants/groupDay";
import { GroupDayData } from "@/types/groupDay";
import { ServerScreenProps } from "@/types/serverData";
import { HttpMethod } from "@/utils/enum";

// One group day and the buyers this person may see on it: the web server's
// answer first (doc 10 §8), then read again after every change.
export const useGroupDay = ({ initial, pending }: ServerScreenProps<[GroupDayData]> = {}) => {
  const { id } = useParams<{ id: string }>();
  const server = useServerData(initial);
  const [data, setData] = useState<GroupDayData | null>(server.first?.[0] ?? null);
  const { sendHttpRequest, error } = useHttp();
  useClearOnHide(() => setData(null));

  const load = useCallback(() => sendHttpRequest({ requestConfig: { url: groupDayApi(id), method: HttpMethod.Get }, successRes: (res) => setData(res.data.data as GroupDayData) }), [sendHttpRequest, id]);
  useEffect(() => {
    if (pending || server.takeServer()) return;
    load();
    // server is this screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, pending]);

  return { id, data, setData, error, load };
};
