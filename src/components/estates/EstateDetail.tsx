"use client";

import EstateAbout from "@/components/estates/EstateAbout";
import EstateShell from "@/components/estates/EstateShell";

// /estates/[id]: the estate's header, then what's known about it.
export default function EstateDetail() {
  return <EstateShell>{(estate) => <EstateAbout estate={estate} />}</EstateShell>;
}
