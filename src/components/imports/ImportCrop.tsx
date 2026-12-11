"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { importCropApi } from "@/constants/import";
import { importsContent } from "@/resources/imports";

// The line of the ledger page a photo row came from, next to its values
// (09 §5). Private like a receipt: fetched with the session, shown from memory.
export default function ImportCrop({ batchId, rowId, label }: { batchId: string; rowId: string; label: string }) {
  const [loaded, setLoaded] = useState<{ rowId: string; url?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let live = true;
    axios
      .get<Blob>(`/api/v1${importCropApi(batchId, rowId)}`, { responseType: "blob" })
      .then((res) => {
        if (!live) return;
        objectUrl = URL.createObjectURL(res.data);
        setLoaded({ rowId, url: objectUrl });
      })
      .catch(() => live && setLoaded({ rowId, failed: true }));
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [batchId, rowId]);

  const current = loaded?.rowId === rowId ? loaded : null;
  if (current?.failed) return <p className="text-c14 text-c5b6b80">{importsContent.cropFailed}</p>;
  if (!current?.url) return <p className="h-12 text-c14 text-c5b6b80">{importsContent.cropLoading}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL, not something next/image can load.
  return <img src={current.url} alt={importsContent.cropAlt(label)} className="max-h-24 w-full rounded-c10 border border-ce2e8f0 object-contain" />;
}
