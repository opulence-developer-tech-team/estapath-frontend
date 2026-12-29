"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { cn } from "@/lib/utils";

interface PrivatePhotoProps {
  // Relative to /api/v1.
  url: string;
  alt: string;
  loading: string;
  failed: string;
  className?: string;
  // Opens the picture by itself, under this name.
  openLabel?: string;
}

// A private picture: it is fetched with the session, like any API request,
// and shown from memory. Never a public link.
export default function PrivatePhoto({ url, alt, loading, failed, className, openLabel }: PrivatePhotoProps) {
  // Kept with the address it is for: a new one shows "loading" until its answer.
  const [loaded, setLoaded] = useState<{ url: string; address?: string } | null>(null);

  useEffect(() => {
    let address: string | null = null;
    let live = true;
    axios
      .get<Blob>(`/api/v1${url}`, { responseType: "blob" })
      .then((res) => {
        if (!live) return;
        address = URL.createObjectURL(res.data);
        setLoaded({ url, address });
      })
      .catch(() => live && setLoaded({ url }));
    return () => {
      live = false;
      if (address) URL.revokeObjectURL(address);
    };
  }, [url]);

  const current = loaded?.url === url ? loaded : null;
  if (!current?.address) return <span className="block text-c14 font-inter-400 text-c5b6b80">{current ? failed : loading}</span>;
  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL, not something next/image can load.
  const image = <img src={current.address} alt={alt} className={cn("max-h-96 w-auto rounded-c12 border border-ce2e8f0 object-contain", className)} />;
  if (!openLabel) return image;
  return (
    <a href={current.address} target="_blank" rel="noopener noreferrer" aria-label={openLabel} className="inline-block self-start">
      {image}
    </a>
  );
}
