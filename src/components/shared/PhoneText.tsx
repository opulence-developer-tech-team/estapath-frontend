"use client";

import { useEffect, useState } from "react";

type Formatter = (e164?: string) => string;
let loaded: Formatter | null = null;

// A phone number in a list row (Part C, 14 December): the phone library
// (27 KB compressed) loads after the screen shows, so the home screen and
// the buyers list don't wait for it on a first visit. Until then the
// stored number shows as it is (+2348031234567).
export default function PhoneText({ e164 }: { e164?: string }) {
  const [format, setFormat] = useState<Formatter | null>(() => loaded);
  useEffect(() => {
    if (format) return;
    let live = true;
    void import("@/utils/phone").then(({ formatPhone }) => {
      loaded = formatPhone;
      if (live) setFormat(() => formatPhone);
    });
    return () => {
      live = false;
    };
  }, [format]);
  return <>{format ? format(e164) : (e164 ?? "")}</>;
}
