import { useEffect, useMemo, useState } from "react";
import { AUTH_API } from "@/constants/auth";
import { useHttp } from "@/hooks/useHttp";
import { PublicMarket } from "@/types/user";
import { HttpMethod } from "@/utils/enum";

// The countries a company can be in, and the one chosen (the first, until
// somebody chooses).
export const useMarkets = () => {
  const { error, sendHttpRequest } = useHttp();
  const [markets, setMarkets] = useState<PublicMarket[]>([]);
  const [country, setCountry] = useState("");

  useEffect(() => {
    sendHttpRequest({
      requestConfig: { url: AUTH_API.MARKETS, method: HttpMethod.Get },
      successRes: (res) => {
        const list = res.data.data.markets as PublicMarket[];
        setMarkets(list);
        setCountry(list[0]?.country ?? "");
      },
    });
  }, [sendHttpRequest]);

  const countryOptions = useMemo(() => markets.map((item) => ({ value: item.country, label: item.name })), [markets]);
  return { market: markets.find((item) => item.country === country), countryOptions, setCountry, error };
};
