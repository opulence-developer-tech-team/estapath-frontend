"use client";

import { useEffect, useState } from "react";
import { useHttp } from "@/hooks/useHttp";
import { ESTATE_API } from "@/constants/estate";
import { OrganizationMarket } from "@/types/estate";
import { HttpMethod } from "@/utils/enum";

// The organisation's market (regions, size units, title documents), loaded
// once per page that needs it.
export const useMarket = () => {
  const { sendHttpRequest, error } = useHttp();
  const [market, setMarket] = useState<OrganizationMarket | null>(null);

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: ESTATE_API.MARKET, method: HttpMethod.Get },
      successRes: (res) => setMarket(res.data.data.market as OrganizationMarket),
    });
  }, [sendHttpRequest]);

  return { market, error };
};
