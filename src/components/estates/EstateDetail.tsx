"use client";

import EstateShell from "@/components/estates/EstateShell";
import UnitsPanel from "@/components/units/UnitsPanel";

// /estates/[id]: the estate's header, then its plots and units.
export default function EstateDetail() {
  return <EstateShell>{(estate, refresh) => <UnitsPanel estate={estate} onChange={refresh} />}</EstateShell>;
}
