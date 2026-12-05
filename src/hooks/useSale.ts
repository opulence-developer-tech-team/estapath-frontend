"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { saleApi } from "@/constants/sale";
import { SaleDetailData } from "@/types/sale";
import { HttpMethod } from "@/utils/enum";

// The sale named in the address (/sales/[id]/…) with the buyer's unapplied
// money; set() takes the copy a save returns.
export const useSale = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [data, setData] = useState<SaleDetailData | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: saleApi(id), method: HttpMethod.Get },
        successRes: (res) => setData(res.data.data as SaleDetailData),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { id, data, setData, error };
};
