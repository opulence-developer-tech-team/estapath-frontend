"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CHECK_EVERY_MS, openRowApi } from "@/constants/today";
import { useHttp } from "@/hooks/useHttp";
import { useWindowFocus } from "@/hooks/useWindowFocus";
import { OpenRowData, OpenRowState, RowQuery } from "@/types/today";
import { HttpMethod } from "@/utils/enum";

// One buyer, read from the server and kept fresh while they are open: every
// 45 seconds and whenever the page is shown again (15 §7.3). `checkedAt` is
// when the question was asked, so a slow answer counts as older, never newer.
export const useOpenRow = (buyerId: string): OpenRowState => {
  const { sendHttpRequest, isLoading, error } = useHttp();
  const [read, setRead] = useState<{ data: OpenRowData | null; checkedAt: number }>({ data: null, checkedAt: 0 });
  const latest = useRef(0);
  const asked = useRef<RowQuery>({});

  const load = useCallback(
    (query?: RowQuery) => {
      if (query) asked.current = { ...asked.current, ...query };
      const request = ++latest.current;
      const checkedAt = Date.now();
      void sendHttpRequest({
        requestConfig: { url: openRowApi(buyerId), method: HttpMethod.Get, params: { ...asked.current } },
        successRes: (res) => request === latest.current && setRead({ data: res.data.data as OpenRowData, checkedAt }),
      });
    },
    [sendHttpRequest, buyerId]
  );
  useEffect(() => {
    load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && load(), CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [load]);
  useWindowFocus(useCallback(() => load(), [load]));

  return { ...read, isLoading, error, load };
};
