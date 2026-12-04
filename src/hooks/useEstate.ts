"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { estateApi } from "@/constants/estate";
import { PublicEstate } from "@/types/estate";
import { HttpMethod } from "@/utils/enum";

// The estate named in the address (/estates/[id]/…), with a reload.
export const useEstate = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [estate, setEstate] = useState<PublicEstate | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: estateApi(id), method: HttpMethod.Get },
        successRes: (res) => setEstate(res.data.data.estate as PublicEstate),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { id, estate, error, refresh };
};
