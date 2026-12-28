"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { PAYMENT_API } from "@/constants/payment";
import { organizationContent } from "@/resources/settings";

// The company's logo as it is printed: private, so fetched with the session
// and shown from memory, like a receipt.
export default function CompanyLogo({ id, alt }: { id: string; alt: string }) {
  // Kept with the id it is for: a new logo shows "loading" until its answer.
  const [loaded, setLoaded] = useState<{ id: string; url?: string } | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let live = true;
    axios
      .get<Blob>(`/api/v1${PAYMENT_API.LOGO}`, { responseType: "blob" })
      .then((res) => {
        if (!live) return;
        objectUrl = URL.createObjectURL(res.data);
        setLoaded({ id, url: objectUrl });
      })
      .catch(() => live && setLoaded({ id }));
    return () => {
      live = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  if (loaded?.id !== id) return <p role="status" aria-label={organizationContent.logoLoading} className="h-14 w-36 animate-pulse rounded-c10 bg-cf1f5f9" />;
  if (!loaded.url) return <p className="text-c14 text-c5b6b80">{organizationContent.logoFailed}</p>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL, not something next/image can load.
  return <img src={loaded.url} alt={alt} className="h-14 max-w-full self-start object-contain object-left" />;
}
