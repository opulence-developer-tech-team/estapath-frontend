"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { receiptApi } from "@/constants/payment";
import { paymentsContent } from "@/resources/payments";
import { cn } from "@/lib/utils";

// A receipt is private: it is fetched with the session, like any API
// request, and shown from memory. Never a public link.
export default function ReceiptImage({ id, className, link = true }: { id: string; className?: string; link?: boolean }) {
  // Kept with the id it is for: a new id shows "loading" until its answer.
  const [loaded, setLoaded] = useState<{ id: string; url?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let live = true;
    axios
      .get<Blob>(`/api/v1${receiptApi(id)}`, { responseType: "blob" })
      .then((res) => {
        if (!live) return;
        objectUrl = URL.createObjectURL(res.data);
        setLoaded({ id, url: objectUrl });
      })
      .catch(() => live && setLoaded({ id, failed: true }));
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  const current = loaded?.id === id ? loaded : null;
  const url = current?.url;
  const failed = current?.failed;
  if (failed) return <p className="text-c14 text-c5b6b80">{paymentsContent.receiptFailed}</p>;
  if (!url) return <p className="text-c14 text-c5b6b80">{paymentsContent.receiptLoading}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL, not something next/image can load.
  const image = <img src={url} alt={paymentsContent.receiptAlt} className={cn("max-h-96 w-auto rounded-c12 border border-ce2e8f0 object-contain", className)} />;
  if (!link) return image;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={paymentsContent.openReceipt} className="inline-block self-start">
      {image}
    </a>
  );
}
