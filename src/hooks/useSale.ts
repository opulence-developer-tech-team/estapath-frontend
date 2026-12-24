"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { saleApi } from "@/constants/sale";
import { SaleDetailData } from "@/types/sale";
import { HttpMethod } from "@/utils/enum";

// The sale named in the address (/sales/[id]/…) with the buyer's unapplied
// money; set() takes the copy a save returns.
// Doc 10 §8 (the sale page): `initial` is the sale the web server read, for
// the first paint only (`take()`: true once, when it is used); `waiting`:
// the server's read is still on its way.
export const useSale = (initial?: SaleDetailData | null, take?: () => boolean, waiting = false) => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [data, setData] = useState<SaleDetailData | null>(initial ?? null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: saleApi(id), method: HttpMethod.Get },
        successRes: (res) => setData(res.data.data as SaleDetailData),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    if (waiting || take?.()) return;
    refresh();
    // take is the screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, waiting]);

  return { id, data, setData, error };
};
