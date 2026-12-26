"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { buyerApi } from "@/constants/buyer";
import { PublicBuyer } from "@/types/buyer";
import { HttpMethod } from "@/utils/enum";

// The buyer named in the address (/buyers/[id]/…), with a setter for the
// copy each card's save returns.
// Doc 10 §8 (the buyer's page): `initial` is the buyer the web server read,
// for the first paint only (`take()`: true once, when it is used);
// `waiting`: the server's read is still on its way.
export const useBuyer = (initial?: PublicBuyer | null, take?: () => boolean, waiting = false) => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [buyer, setBuyer] = useState<PublicBuyer | null>(initial ?? null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: buyerApi(id), method: HttpMethod.Get },
        successRes: (res) => setBuyer(res.data.data.buyer as PublicBuyer),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    if (waiting || take?.()) return;
    refresh();
    // take is the screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh, waiting]);

  return { id, buyer, setBuyer, error, refresh };
};
