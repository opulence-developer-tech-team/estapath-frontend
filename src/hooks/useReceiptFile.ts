"use client";

import { useCallback, useEffect, useState } from "react";
import { isAxiosError } from "axios";
import axios from "@/lib/axios";

// A made PDF, fetched with the session and kept in memory. It is on the
// phone before the button works: a share sheet opens only straight after a
// tap, and on a slow connection the file would come too late (17 §A6).
export const useReceiptFile = (url: string | null, name: string) => {
  const [loaded, setLoaded] = useState<{ url: string; file?: File; failed?: boolean; isRefused?: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    const leaving = new AbortController();
    axios
      .get<Blob>(`/api/v1${url}`, { responseType: "blob", signal: leaving.signal })
      .then((res) => setLoaded({ url, file: new File([res.data], name, { type: "application/pdf" }) }))
      .catch((error) => !leaving.signal.aborted && setLoaded({ url, failed: true, isRefused: isAxiosError(error) && error.response?.status === 409 }));
    return () => leaving.abort();
  }, [url, name, attempt]);

  const current = loaded?.url === url ? loaded : null;
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((was) => was + 1);
  }, []);
  return { file: current?.file ?? null, failed: Boolean(current?.failed), isRefused: Boolean(current?.isRefused), retry };
};

// Saves a file already on the phone, under its own name.
export const saveFile = (file: File) => {
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = file.name;
  link.click();
  // The browser reads it just after the tap.
  setTimeout(() => URL.revokeObjectURL(address), 60_000);
};
