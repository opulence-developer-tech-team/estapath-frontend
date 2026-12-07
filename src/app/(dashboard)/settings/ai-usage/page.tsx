import type { Metadata } from "next";
import OwnerOnly from "@/components/dashboard/OwnerOnly";
import AiUsagePanel from "@/components/ai/AiUsagePanel";

// Rendered after the session loads in the browser (see the layout).
export const instant = false;

export const metadata: Metadata = { title: "AI usage" };

export default function Page() {
  return (
    <OwnerOnly>
      <AiUsagePanel />
    </OwnerOnly>
  );
}
