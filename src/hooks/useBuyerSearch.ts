"use client";

import { useEffect, useRef, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { BUYER_API } from "@/constants/buyer";
import { BuyerPage, BuyerSummary } from "@/types/buyer";
import { HttpMethod } from "@/utils/enum";

const SEARCH_DELAY_MS = 300;
export const BUYERS_SHOWN = 20;

// The first buyers that match, for choosing some for a group day.
export const useBuyerSearch = () => {
  const { sendHttpRequest, error } = useHttp();
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<BuyerSummary[] | null>(null);

  // Only the latest search's answer is shown.
  const latest = useRef(0);
  useEffect(() => {
    const request = ++latest.current;
    const timer = window.setTimeout(
      () =>
        sendHttpRequest({
          requestConfig: { url: BUYER_API.BUYERS, method: HttpMethod.Get, params: { limit: BUYERS_SHOWN, ...(search.trim() && { search: search.trim() }) } },
          successRes: (res) => request === latest.current && setFound((res.data.data as BuyerPage).buyers),
        }),
      search ? SEARCH_DELAY_MS : 0
    );
    return () => window.clearTimeout(timer);
  }, [sendHttpRequest, search]);

  return { search, setSearch, found, error };
};
