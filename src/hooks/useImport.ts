"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useHttp } from "@/hooks/useHttp";
import { IMPORT_POLL_MS, importApi, importPollDelay } from "@/constants/import";
import { PublicImport } from "@/types/import";
import { HttpMethod } from "@/utils/enum";

// The import named in the address (/imports/[id]). While Estapath works on
// it (reading, checking, importing, undoing) it is read again every
// IMPORT_POLL_MS for the progress line; set() takes the copy an action returns.
// A check that fails (a slow line, the server busy) doesn't stop the polling:
// it waits longer each time, up to 15 s, says "Reconnecting…", and goes back
// to normal on the next answer (A2). Only "not found" or "not allowed" stops it.
export const useImport = () => {
  const { id } = useParams<{ id: string }>();
  const { sendHttpRequest, error } = useHttp();
  const [batch, setBatch] = useState<PublicImport | null>(null);
  const [failures, setFailures] = useState(0);
  const [stopped, setStopped] = useState(false);

  const refresh = useCallback(() => {
    const outcome = { ok: false };
    return sendHttpRequest({
      requestConfig: { url: importApi(id), method: HttpMethod.Get },
      successRes: (res) => {
        outcome.ok = true;
        setBatch(res.data.data.batch as PublicImport);
      },
      errorRes: (res) => {
        // A definite answer: show it, and stop asking.
        if (res.status >= 400 && res.status < 500) setStopped(true);
      },
    }).then(() => setFailures((count) => (outcome.ok ? 0 : count + 1)));
  }, [sendHttpRequest, id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const working = Boolean(batch?.working);
  useEffect(() => {
    if (stopped || (!working && failures === 0)) return;
    const timer = setTimeout(() => void refresh(), failures ? importPollDelay(failures) : IMPORT_POLL_MS);
    return () => clearTimeout(timer);
  }, [working, batch, failures, stopped, refresh]);

  // Only once there is an import on screen: before that, the error shows.
  const reconnecting = failures > 0 && !stopped && batch !== null;
  return { id, batch, setBatch, refresh, error: reconnecting ? null : error, reconnecting };
};
