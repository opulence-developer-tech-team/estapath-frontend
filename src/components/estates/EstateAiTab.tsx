"use client";

import EstateShell from "@/components/estates/EstateShell";
import EstateAiPanel from "@/components/ai/EstateAiPanel";

// /estates/[id]/ai: the estate's Estapath AI switch, checklist and suggestions.
export default function EstateAiTab() {
  return <EstateShell>{(estate, refresh) => <EstateAiPanel estate={estate} onChange={refresh} />}</EstateShell>;
}
