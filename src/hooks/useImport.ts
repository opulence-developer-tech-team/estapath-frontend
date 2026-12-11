"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { IMPORT_POLL_MS, importApi } from "@/constants/import";
import { PublicImport } from "@/types/import";
import { HttpMethod } from "@/utils/enum";

// The import named in the address (/imports/[id]). While Estapath works on
// it (reading, checking, importing, undoing) it is read again every
// IMPORT_POLL_MS for the progress line; set() takes the copy an action returns.
export const useImport = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [batch, setBatch] = useState<PublicImport | null>(null);

  const refresh = useCallback(
    () =>
      sendHttpRequest({
        requestConfig: { url: importApi(id), method: HttpMethod.Get },
        successRes: (res) => setBatch(res.data.data.batch as PublicImport),
      }),
    [sendHttpRequest, id]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const working = Boolean(batch?.working);
  useEffect(() => {
    if (!working) return;
    const timer = setTimeout(() => void refresh(), IMPORT_POLL_MS);
    return () => clearTimeout(timer);
  }, [working, batch, refresh]);

  return { id, batch, setBatch, refresh, error };
};
