"use client";

import EstatePageCard from "@/components/estatePage/EstatePageCard";
import EstateShell from "@/components/estates/EstateShell";

// /estates/[id]/page: the estate's public page, its sharing and its visits.
export default function EstatePageTab() {
  return <EstateShell>{(estate, refresh) => <EstatePageCard estate={estate} onChange={refresh} />}</EstateShell>;
}
