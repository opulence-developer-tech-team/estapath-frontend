"use client";

import { useEffect } from "react";
import { useHttp } from "@/hooks/useHttp";
import { openMessages } from "@/lib/openMessages";
import { REMOVAL_API } from "@/constants/removal";
import { HttpMethod } from "@/utils/enum";

// This phone may hold the name of a buyer whose details were removed since
// (18 §E5), in a message opened and not answered for. Asked once when the app
// opens, and only if it holds any; the server says which buyers are gone.
export const useGoneBuyers = (userId?: string) => {
  const { sendHttpRequest } = useHttp();
  useEffect(() => {
    if (!userId) return;
    const ids = openMessages.buyerIds();
    if (!ids.length) return;
    void sendHttpRequest({
      requestConfig: { url: REMOVAL_API.GONE, method: HttpMethod.Get, params: { ids: ids.join(",") } },
      successRes: (res) => openMessages.forgetBuyers(res.data.data.buyerIds as string[]),
      errorRes: () => false,
    });
  }, [userId, sendHttpRequest]);
};
