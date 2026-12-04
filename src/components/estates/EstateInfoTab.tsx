"use client";

import EstateShell from "@/components/estates/EstateShell";
import PropertyInfoPanel from "@/components/propertyInfo/PropertyInfoPanel";

// /estates/[id]/information: what the team and the AI may tell buyers.
export default function EstateInfoTab() {
  return <EstateShell>{(estate, refresh) => <PropertyInfoPanel estate={estate} onChange={refresh} />}</EstateShell>;
}
