"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Where the phone gallery is (Part B): one dot per photo, the shown one
// longer. Phones only; from 640 px the photos are a grid. The dots only
// show the position, so screen readers skip them (each photo is a link
// with its number).
export default function GalleryDots({ listId, count }: { listId: string; count: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const list = document.getElementById(listId);
    if (!list) return;
    const onScroll = () => {
      const first = list.firstElementChild as HTMLElement | null;
      if (!first) return;
      const step = first.offsetWidth + parseFloat(getComputedStyle(list).columnGap || "0");
      setShown(Math.min(count - 1, Math.max(0, Math.round(list.scrollLeft / step))));
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => list.removeEventListener("scroll", onScroll);
  }, [listId, count]);

  if (count < 2) return null;
  return (
    <span aria-hidden className="flex justify-center gap-1.5 pt-1 sm:hidden">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={cn("h-2 rounded-full transition-all", index === shown ? "w-5 bg-c1a5c48" : "w-2 bg-c7c8ba1")} />
      ))}
    </span>
  );
}
