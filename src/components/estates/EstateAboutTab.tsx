"use client";

import EstateAbout from "@/components/estates/EstateAbout";
import EstateShell from "@/components/estates/EstateShell";

// /estates/[id]/about: the estate's address, map link and description.
export default function EstateAboutTab() {
  return <EstateShell>{(estate) => <EstateAbout estate={estate} />}</EstateShell>;
}
