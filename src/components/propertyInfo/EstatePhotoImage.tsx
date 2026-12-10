"use client";

import { useEffect, useState } from "react";
import axios from "@/lib/axios";
import { estatePhotoApi } from "@/constants/estate";
import { editorContent } from "@/resources/propertyInfo";
import { cn } from "@/lib/utils";
import { PhotoSize } from "@/utils/enum";

// An estate photo inside the app: fetched with the session (drafts' photos
// are not public) and shown from memory, like receipts.
export default function EstatePhotoImage({ id, alt, className, size = PhotoSize.Phone }: { id: string; alt: string; className?: string; size?: PhotoSize }) {
  const [loaded, setLoaded] = useState<{ id: string; url?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let live = true;
    axios
      .get<Blob>(`/api/v1${estatePhotoApi(id, size)}`, { responseType: "blob" })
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
  }, [id, size]);

  const current = loaded?.id === id ? loaded : null;
  if (current?.failed) return <p className={cn("grid place-items-center bg-cf1f5f9 p-2 text-center text-c12 text-c5b6b80", className)}>{editorContent.photoFailed}</p>;
  if (!current?.url) return <p role="status" aria-label={editorContent.photoLoading} className={cn("animate-pulse bg-cf1f5f9", className)} />;
  // eslint-disable-next-line @next/next/no-img-element -- a blob: URL, not something next/image can load.
  return <img src={current.url} alt={alt} className={cn("object-cover", className)} />;
}
