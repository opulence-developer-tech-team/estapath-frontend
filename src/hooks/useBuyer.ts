"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { PublicBuyer } from "@/types/buyer";
import { HttpMethod } from "@/utils/enum";

// The buyer named in the address (/buyers/[id]/…), with a setter for the
// copy each card's save returns.
export const useBuyer = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [buyer, setBuyer] = useState<PublicBuyer | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: buyerApi(id), method: HttpMethod.Get },
        successRes: (res) => setBuyer(res.data.data.buyer as PublicBuyer),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { id, buyer, setBuyer, error };
};
